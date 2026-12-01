// Reglas de validación del registro integral (mismas que la web y que el backend:
// ClienteRequestDTO, DomicilioDTO, InformacionLaboralDTO, RegistroClienteRequestDTO).
// El backend vuelve a validar todo al enviar.

import '../../models/registro_models.dart';
import 'password_policy.dart';

/// Mensaje cuando el correo ya pertenece a otra cuenta (mismo texto que el backend y la web).
const String mensajeCorreoRegistrado = 'Este correo ya está registrado. Usa otro correo o inicia sesión.';

/// Correo tal como se envía al backend (sin espacios y en minúsculas).
String normalizarCorreo(String correo) => correo.trim().toLowerCase();

/// Datos que la contraseña no debe contener (mismo criterio que el backend y la web).
List<String> datosPersonalesContrasena(Map<String, String> f) =>
    ['username', 'correo', 'nombre', 'apellidoPaterno'].map((c) => (f[c] ?? '').trim()).toList();

/// Campos del formulario, agrupados por etapa del stepper.
class CamposRegistro {
  static const etapa1 = [
    'nombre', 'segundoNombre', 'apellidoPaterno', 'apellidoMaterno', 'fechaNacimiento', 'sexo',
    'entidadNacimiento', 'estadoCivil', 'correo', 'telefonoMovil', 'curp', 'rfc',
  ];
  static const etapa2 = [
    'codigoPostal', 'estado', 'municipio', 'ciudad', 'localidad', 'colonia', 'calle', 'numeroExterior', 'numeroInterior',
  ];
  static const etapa3 = ['profesionClave', 'empresa', 'rangoSalarialClave', 'ingresoMensual'];
  static const etapa4 = ['username', 'password', 'confirmacionPassword'];
  static const porEtapa = {1: etapa1, 2: etapa2, 3: etapa3, 4: etapa4};

  /// Datos de los que se calculan CURP y RFC: si cambia alguno, las claves se invalidan.
  static const origenClaves = [
    'nombre', 'segundoNombre', 'apellidoPaterno', 'apellidoMaterno', 'fechaNacimiento', 'sexo', 'entidadNacimiento',
  ];

  static List<String> get todos => [...etapa1, ...etapa2, ...etapa3, ...etapa4];
}

class ContextoValidacion {
  final List<RangoSalarial> rangos;
  /// Colonias de SEPOMEX para el CP (vacío si se captura a mano).
  final List<String> colonias;
  /// Municipios del estado elegido cuando el domicilio se captura por estado y municipio (sin CP de SEPOMEX).
  final List<String> municipios;
  final DateTime? hoy;

  const ContextoValidacion({this.rangos = const [], this.colonias = const [], this.municipios = const [], this.hoy});
}

const _letras = r'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
final _palabras = RegExp('^[$_letras]+( [$_letras]+)*\$');
final _caracteresNombre = RegExp('^[$_letras ]+\$');
final _correo = RegExp(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$');
final _curp = RegExp(r'^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$');
final _rfc = RegExp(r'^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$');
final _calle = RegExp(r'^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,#-]+$');
final _colonia = RegExp(r"^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,#\-()'/°]+$");
final _municipio = RegExp(r"^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.,\-()']+$");
final _numero = RegExp(r'^[a-zA-Z0-9\s\-/#]+$');
final _usuario = RegExp(r'^[A-Za-z0-9._-]+$');

/// Nombre o apellido: 3 a 62 caracteres, solo letras, un espacio entre palabras, sin espacios sobrantes.
String? validarNombrePropio(String valor, String etiqueta, {bool obligatorio = true}) {
  if (valor.isEmpty) return obligatorio ? '$etiqueta es obligatorio.' : null;
  if (valor.trim().isEmpty) return '$etiqueta no puede contener solo espacios.';
  if (valor != valor.trim()) return '$etiqueta no debe iniciar ni terminar con espacios.';
  if (RegExp(r'\s{2,}').hasMatch(valor)) return '$etiqueta no debe contener espacios dobles.';
  if (!_caracteresNombre.hasMatch(valor) || !_palabras.hasMatch(valor)) {
    return '$etiqueta solo debe contener letras (se permiten acentos y ñ).';
  }
  if (valor.length < 3 || valor.length > 62) return '$etiqueta debe contener entre 3 y 62 caracteres.';
  return null;
}

DateTime? _fecha(String v) {
  final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(v);
  if (m == null) return null;
  final a = int.parse(m.group(1)!), mes = int.parse(m.group(2)!), d = int.parse(m.group(3)!);
  final f = DateTime(a, mes, d);
  return (f.year == a && f.month == mes && f.day == d) ? f : null;
}

int calcularEdad(DateTime nacimiento, DateTime hoy) {
  var edad = hoy.year - nacimiento.year;
  if (hoy.month < nacimiento.month || (hoy.month == nacimiento.month && hoy.day < nacimiento.day)) edad--;
  return edad;
}

String? validarFechaNacimiento(String v, {DateTime? hoy}) {
  final ahora = hoy ?? DateTime.now();
  if (v.isEmpty) return 'La fecha de nacimiento es obligatoria.';
  final f = _fecha(v);
  if (f == null) return 'La fecha de nacimiento no es válida (AAAA-MM-DD).';
  if (!f.isBefore(ahora)) return 'La fecha de nacimiento debe ser una fecha pasada.';
  final edad = calcularEdad(f, ahora);
  if (edad < 18) return 'Debes ser mayor de edad (mínimo 18 años) para registrarte.';
  if (edad > 120) return 'La fecha de nacimiento no es válida (edad mayor a 120 años).';
  return null;
}

RangoSalarial? _rango(Map<String, String> f, ContextoValidacion ctx) {
  for (final r in ctx.rangos) {
    if (r.clave == f['rangoSalarialClave']) return r;
  }
  return null;
}

/// Valida un campo y devuelve el mensaje específico, o null si es válido.
String? validarCampo(String campo, Map<String, String> f, [ContextoValidacion ctx = const ContextoValidacion()]) {
  final v = f[campo] ?? '';
  switch (campo) {
    case 'nombre':
      return validarNombrePropio(v, 'El nombre');
    case 'segundoNombre':
      return validarNombrePropio(v, 'El segundo nombre', obligatorio: false);
    case 'apellidoPaterno':
      return validarNombrePropio(v, 'El apellido paterno');
    case 'apellidoMaterno':
      return validarNombrePropio(v, 'El apellido materno');
    case 'fechaNacimiento':
      return validarFechaNacimiento(v, hoy: ctx.hoy);
    case 'sexo':
      return const ['M', 'F', 'X'].contains(v) ? null : 'Selecciona el sexo.';
    case 'entidadNacimiento':
      return RegExp(r'^[A-Z]{2}$').hasMatch(v) ? null : 'Selecciona la entidad de nacimiento.';
    case 'estadoCivil':
      return v.isNotEmpty ? null : 'Selecciona tu estado civil.';
    case 'correo':
      if (v.trim().isEmpty) return 'El correo electrónico es obligatorio.';
      if (v != v.trim()) return 'El correo no debe contener espacios.';
      if (v.length > 100) return 'El correo no puede exceder 100 caracteres.';
      return _correo.hasMatch(v) ? null : 'Ingresa un correo válido con formato usuario@dominio.ext.';
    case 'telefonoMovil':
      if (v.isEmpty) return 'El teléfono móvil es obligatorio.';
      return RegExp(r'^\d{10}$').hasMatch(v) ? null : 'El teléfono móvil debe contener exactamente 10 dígitos numéricos.';
    case 'curp':
      if (v.isEmpty) return 'La CURP se genera al completar correctamente los datos personales.';
      return _curp.hasMatch(v) ? null : 'El formato de la CURP es inválido (18 caracteres).';
    case 'rfc':
      if (v.isEmpty) return 'El RFC se genera al completar correctamente los datos personales.';
      return _rfc.hasMatch(v) ? null : 'El RFC debe tener 13 caracteres (persona física con homoclave).';
    case 'codigoPostal':
      if (v.isEmpty) return 'El código postal es obligatorio.';
      return RegExp(r'^\d{5}$').hasMatch(v) ? null : 'El código postal debe contener exactamente 5 dígitos.';
    case 'estado':
      if (v.trim().isEmpty) return 'El estado es obligatorio.';
      return _municipio.hasMatch(v) ? null : 'El estado contiene caracteres no permitidos.';
    case 'municipio':
      if (v.trim().isEmpty) return 'El municipio o alcaldía es obligatorio.';
      if (!_municipio.hasMatch(v)) return 'El municipio contiene caracteres no permitidos.';
      if (ctx.municipios.isNotEmpty && !ctx.municipios.contains(v)) return 'Selecciona un municipio del estado elegido.';
      return null;
    case 'ciudad':
    case 'localidad':
      return v.length > 255 ? 'No puede exceder 255 caracteres.' : null;
    case 'colonia':
      if (v.trim().isEmpty) return 'Selecciona o captura la colonia.';
      if (ctx.colonias.isNotEmpty && !ctx.colonias.contains(v)) {
        return 'La colonia debe ser una de las registradas para el código postal.';
      }
      return _colonia.hasMatch(v) ? null : 'La colonia contiene caracteres no permitidos.';
    case 'calle':
      if (v.trim().isEmpty) return 'La calle es obligatoria.';
      if (v.trim().length < 2) return 'La calle debe contener al menos 2 caracteres.';
      return _calle.hasMatch(v) ? null : 'La calle contiene caracteres no permitidos.';
    case 'numeroExterior':
      if (v.trim().isEmpty) return 'El número exterior es obligatorio.';
      if (v.length > 20) return 'El número exterior no puede exceder 20 caracteres.';
      return _numero.hasMatch(v) ? null : 'El número exterior contiene caracteres no permitidos.';
    case 'numeroInterior':
      if (v.isEmpty) return null;
      if (v.length > 20) return 'El número interior no puede exceder 20 caracteres.';
      return _numero.hasMatch(v) ? null : 'El número interior contiene caracteres no permitidos.';
    case 'profesionClave':
      return v.isNotEmpty ? null : 'Selecciona tu profesión u ocupación.';
    case 'empresa':
      if (v.trim().isEmpty) return 'La empresa o lugar de trabajo es obligatorio.';
      if (v.trim().length < 2 || v.length > 100) return 'La empresa debe contener entre 2 y 100 caracteres.';
      return null;
    case 'rangoSalarialClave':
      if (v.isEmpty) return 'Selecciona tu rango salarial.';
      if (ctx.rangos.isNotEmpty && _rango(f, ctx) == null) return 'El rango salarial no es una opción permitida.';
      return null;
    case 'ingresoMensual':
      if (v.trim().isEmpty) return 'El ingreso mensual es obligatorio.';
      if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(v)) return 'El ingreso mensual debe ser un número con hasta 2 decimales.';
      final monto = double.parse(v);
      if (monto <= 0) return 'El ingreso mensual debe ser mayor que cero.';
      final rango = _rango(f, ctx);
      if (rango != null && !rango.contiene(monto)) {
        return 'El ingreso no corresponde al rango seleccionado (${rango.descripcion}).';
      }
      return null;
    case 'username':
      if (v.isEmpty) return 'El nombre de usuario es obligatorio.';
      if (v.length < 4 || v.length > 50) return 'El usuario debe tener entre 4 y 50 caracteres.';
      return _usuario.hasMatch(v) ? null : 'El usuario solo admite letras, números, punto, guion y guion bajo, sin espacios.';
    case 'password':
      // No se recorta: los espacios al inicio o al final son parte de la política
      return errorContrasena(v, datosPersonalesContrasena(f));
    case 'confirmacionPassword':
      if (v.isEmpty) return 'Confirma tu contraseña.';
      return v == f['password'] ? null : 'Las contraseñas no coinciden.';
  }
  return null;
}

/// Errores de una etapa; vacío significa que se puede avanzar.
Map<String, String> validarEtapa(int etapa, Map<String, String> f, [ContextoValidacion ctx = const ContextoValidacion()]) {
  final errores = <String, String>{};
  for (final campo in CamposRegistro.porEtapa[etapa] ?? const <String>[]) {
    final e = validarCampo(campo, f, ctx);
    if (e != null) errores[campo] = e;
  }
  return errores;
}

bool datosClaveValidos(Map<String, String> f, [ContextoValidacion ctx = const ContextoValidacion()]) =>
    CamposRegistro.origenClaves.every((c) => validarCampo(c, f, ctx) == null);

/// Huella de los datos de origen de CURP/RFC.
String firmaDatosClave(Map<String, String> f) => CamposRegistro.origenClaves.map((c) => f[c] ?? '').join('|');

Map<String, dynamic> solicitudClaves(Map<String, String> f) => {
      'nombre': f['nombre'],
      if ((f['segundoNombre'] ?? '').isNotEmpty) 'segundoNombre': f['segundoNombre'],
      'apellidoPaterno': f['apellidoPaterno'],
      'apellidoMaterno': f['apellidoMaterno'],
      'fechaNacimiento': f['fechaNacimiento'],
      'sexo': f['sexo'],
      'entidadNacimiento': f['entidadNacimiento'],
    };

/// Solicitud única POST /api/v1/registro.
Map<String, dynamic> construirSolicitudRegistro(Map<String, String> f, String nombreProfesion) {
  String? opcional(String c) => (f[c] ?? '').trim().isEmpty ? null : f[c]!.trim();
  return {
    'cliente': {
      'nombre': f['nombre'],
      if (opcional('segundoNombre') != null) 'segundoNombre': opcional('segundoNombre'),
      'apellidoPaterno': f['apellidoPaterno'],
      'apellidoMaterno': f['apellidoMaterno'],
      'fechaNacimiento': f['fechaNacimiento'],
      'curp': (f['curp'] ?? '').toUpperCase(),
      'rfc': (f['rfc'] ?? '').toUpperCase(),
      'sexo': f['sexo'],
      'entidadNacimiento': f['entidadNacimiento'],
      'nacionalidad': 'MEXICANA',
      'estadoCivil': f['estadoCivil'],
      'correo': (f['correo'] ?? '').trim().toLowerCase(),
      'telefonoMovil': f['telefonoMovil'],
      'informacionLaboral': {
        'ocupacion': nombreProfesion,
        'empresa': (f['empresa'] ?? '').trim(),
        'ingresoMensual': double.tryParse(f['ingresoMensual'] ?? '') ?? 0,
        'profesionClave': f['profesionClave'],
        'rangoSalarialClave': f['rangoSalarialClave'],
      },
      'domicilio': {
        'calle': (f['calle'] ?? '').trim(),
        'numeroExterior': (f['numeroExterior'] ?? '').trim(),
        if (opcional('numeroInterior') != null) 'numeroInterior': opcional('numeroInterior'),
        'colonia': f['colonia'],
        'municipio': f['municipio'],
        'estado': f['estado'],
        if (opcional('ciudad') != null) 'ciudad': opcional('ciudad'),
        if (opcional('localidad') != null) 'localidad': opcional('localidad'),
        'codigoPostal': f['codigoPostal'],
        'pais': 'MÉXICO',
      },
    },
    'credenciales': {
      'username': f['username'],
      'password': f['password'],
      'confirmacionPassword': f['confirmacionPassword'],
    },
  };
}

const _rutaACampo = {
  'cliente.telefonoMovil': 'telefonoMovil',
  'cliente.movil': 'telefonoMovil',
  'cliente.informacionLaboral.ocupacion': 'profesionClave',
  'credenciales.confirmacionPassword': 'confirmacionPassword',
};

/// Convierte el error del backend en errores por campo (validación y duplicados 409).
Map<String, String> erroresDesdeBackend(String mensaje) {
  final errores = <String, String>{};
  final campos = CamposRegistro.todos;
  final inicio = mensaje.indexOf('{');
  if (mensaje.startsWith('Datos no validos') && inicio >= 0) {
    final cuerpo = mensaje.substring(inicio + 1, mensaje.lastIndexOf('}'));
    for (final parte in cuerpo.split(RegExp(r', (?=[\w.]+=)'))) {
      final igual = parte.indexOf('=');
      if (igual < 0) continue;
      final ruta = parte.substring(0, igual).trim();
      final texto = parte.substring(igual + 1).trim();
      final ultimo = ruta.split('.').last;
      final campo = _rutaACampo[ruta] ?? (campos.contains(ultimo) ? ultimo : null);
      if (campo != null) errores[campo] = texto;
    }
    return errores;
  }
  final bajo = mensaje.toLowerCase();
  if (bajo.contains('curp')) {
    errores['curp'] = mensaje;
  } else if (bajo.contains('rfc')) {
    errores['rfc'] = mensaje;
  } else if (bajo.contains('correo')) {
    errores['correo'] = mensaje;
  } else if (bajo.contains('usuario')) {
    errores['username'] = mensaje;
  } else if (bajo.contains('colonia')) {
    errores['colonia'] = mensaje;
  } else if (bajo.contains('código postal') || bajo.contains('municipio')) {
    errores['codigoPostal'] = mensaje;
  } else if (bajo.contains('ingreso')) {
    errores['ingresoMensual'] = mensaje;
  }
  return errores;
}

int etapaDeCampo(String campo) {
  for (final e in CamposRegistro.porEtapa.entries) {
    if (e.value.contains(campo)) return e.key;
  }
  return 1;
}
