import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/registro_validators.dart';
import '../../models/registro_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../theme/app_theme.dart';
import '../../widgets/indicador_fortaleza.dart';

/// Registro integral en 5 etapas (igual que la web). Un único envío a POST /api/v1/registro crea cliente,
/// domicilio, información laboral, cuenta con saldo inicial y usuario, en una sola transacción.
class RegistroScreen extends StatefulWidget {
  final AppStateController controller;

  const RegistroScreen({super.key, required this.controller});

  @override
  State<RegistroScreen> createState() => _RegistroScreenState();
}

enum _EstadoClaves { pendiente, calculando, calculada, error }

enum _EstadoCp { inactivo, consultando, encontrado, noExiste, manual }
enum _EstadoMunicipios { inactivo, cargando, listo, error }
enum _EstadoCorreo { inactivo, consultando, disponible, registrado, error }

class _RegistroScreenState extends State<RegistroScreen> {
  static const _titulos = ['Datos personales', 'Domicilio', 'Información laboral', 'Credenciales', 'Confirmación'];

  final Map<String, String> _form = {for (final c in CamposRegistro.todos) c: ''};
  final Map<String, TextEditingController> _ctrl = {};
  final Set<String> _tocados = {};
  final Set<int> _etapasIntentadas = {};
  Map<String, String> _erroresServidor = {};

  int _etapa = 1;
  bool _enviando = false;
  String? _errorGeneral;
  RegistroResultado? _resultado;

  // Catálogos
  List<Profesion> _profesiones = [];
  List<RangoSalarial> _rangos = [];
  List<OpcionCatalogo> _entidades = [];
  List<OpcionCatalogo> _estadosCiviles = [];
  bool _cargandoCatalogos = true;
  String? _errorCatalogos;

  // CURP / RFC
  _EstadoClaves _claves = _EstadoClaves.pendiente;
  String? _errorClaves;
  String? _advertenciaClaves;
  bool _clavesEditadas = false;
  String? _curpCalculada;
  String? _rfcCalculado;
  String _firmaActual = '';
  int _solicitudClaves = 0;
  Timer? _debounceClaves;

  // Correo: se verifica en cuanto tiene formato válido que no esté registrado
  Timer? _debounceCorreo;
  _EstadoCorreo _correoEstado = _EstadoCorreo.inactivo;
  String _correoVerificado = '';
  int _solicitudCorreo = 0;

  // Código postal
  _EstadoCp _cp = _EstadoCp.inactivo;
  List<String> _colonias = [];
  String? _mensajeCp;
  String? _fuenteCp;
  String _cpConsultado = '';

  // Estado → municipios (alternativa cuando el código postal no se puede consultar)
  _EstadoMunicipios _estadoMunicipios = _EstadoMunicipios.inactivo;
  List<String> _municipios = [];
  String? _mensajeMunicipios;
  int _solicitudMunicipios = 0;

  @override
  void initState() {
    super.initState();
    for (final c in CamposRegistro.todos) {
      _ctrl[c] = TextEditingController();
    }
    _cargarCatalogos();
  }

  @override
  void dispose() {
    _debounceClaves?.cancel();
    _debounceCorreo?.cancel();
    for (final c in _ctrl.values) {
      c.dispose();
    }
    super.dispose();
  }

  ContextoValidacion get _ctx => ContextoValidacion(
        rangos: _rangos,
        colonias: _cp == _EstadoCp.encontrado ? _colonias : const [],
        municipios: _cp == _EstadoCp.manual && _estadoMunicipios == _EstadoMunicipios.listo ? _municipios : const [],
      );

  /// Estados de México para el domicilio (mismo catálogo que la entidad de nacimiento, sin «extranjero»).
  List<OpcionCatalogo> get _estadosDomicilio => _entidades.where((e) => e.clave != 'NE').toList();

  /// Al elegir el estado se limpia el municipio y se cargan solo los municipios de ese estado.
  Future<void> _alCambiarEstadoDomicilio(String nombre) async {
    _actualizar('estado', nombre, desdeControlador: false);
    _actualizar('municipio', '', desdeControlador: false);
    _tocados.remove('municipio');
    final clave = _estadosDomicilio.where((e) => e.nombre == nombre).map((e) => e.clave).firstOrNull;
    final solicitud = ++_solicitudMunicipios;
    if (clave == null) {
      setState(() {
        _estadoMunicipios = _EstadoMunicipios.inactivo;
        _municipios = [];
      });
      return;
    }
    setState(() {
      _estadoMunicipios = _EstadoMunicipios.cargando;
      _municipios = [];
    });
    try {
      final lista = await widget.controller.apiService.consultarMunicipios(clave);
      if (!mounted || solicitud != _solicitudMunicipios) return;
      setState(() {
        _municipios = lista;
        _estadoMunicipios = _EstadoMunicipios.listo;
      });
    } catch (e) {
      if (!mounted || solicitud != _solicitudMunicipios) return;
      setState(() {
        _mensajeMunicipios = e.toString();
        _estadoMunicipios = _EstadoMunicipios.error;
      });
    }
  }

  Future<void> _cargarCatalogos() async {
    setState(() {
      _cargandoCatalogos = true;
      _errorCatalogos = null;
    });
    final api = widget.controller.apiService;
    try {
      final r = await Future.wait([
        api.obtenerProfesiones(),
        api.obtenerRangosSalariales(),
        api.obtenerEntidades(),
        api.obtenerEstadosCiviles(),
      ]);
      if (!mounted) return;
      setState(() {
        _profesiones = r[0] as List<Profesion>;
        _rangos = r[1] as List<RangoSalarial>;
        _entidades = r[2] as List<OpcionCatalogo>;
        _estadosCiviles = r[3] as List<OpcionCatalogo>;
        if (_profesiones.isEmpty || _rangos.isEmpty || _entidades.isEmpty || _estadosCiviles.isEmpty) {
          _errorCatalogos = 'Algún catálogo llegó vacío. Intenta de nuevo.';
        }
      });
    } catch (e) {
      if (mounted) setState(() => _errorCatalogos = 'No fue posible cargar los catálogos: $e');
    } finally {
      if (mounted) setState(() => _cargandoCatalogos = false);
    }
  }

  // ───────────────── Cambios de campos ─────────────────

  void _actualizar(String campo, String valor, {bool desdeControlador = true}) {
    if (!desdeControlador && _ctrl[campo]!.text != valor) {
      _ctrl[campo]!.text = valor;
    }
    setState(() {
      _form[campo] = valor;
      _tocados.add(campo);
      _erroresServidor.remove(campo);
    });
    if (CamposRegistro.origenClaves.contains(campo)) _alCambiarOrigenClaves();
    if (campo == 'codigoPostal') _alCambiarCp();
    if (campo == 'correo') _alCambiarCorreo();
  }

  void _asignar(String campo, String valor) {
    _form[campo] = valor;
    if (_ctrl[campo]!.text != valor) _ctrl[campo]!.text = valor;
  }

  /// CURP/RFC: se calculan solo con datos válidos y se invalidan cuando cambia un dato de origen.
  void _alCambiarOrigenClaves() {
    final firma = firmaDatosClave(_form);
    if (firma == _firmaActual) return;
    _firmaActual = firma;
    _debounceClaves?.cancel();
    final id = ++_solicitudClaves;
    setState(() {
      _asignar('curp', '');
      _asignar('rfc', '');
      _clavesEditadas = false;
      _errorClaves = null;
      _claves = datosClaveValidos(_form, _ctx) ? _EstadoClaves.calculando : _EstadoClaves.pendiente;
    });
    if (_claves != _EstadoClaves.calculando) return;
    _debounceClaves = Timer(const Duration(milliseconds: 450), () async {
      try {
        final r = await widget.controller.apiService.calcularClaves(solicitudClaves(_form));
        if (!mounted || id != _solicitudClaves) return;
        setState(() {
          _asignar('curp', r.curp);
          _asignar('rfc', r.rfc);
          _curpCalculada = r.curp;
          _rfcCalculado = r.rfc;
          _advertenciaClaves = r.advertencia;
          _claves = _EstadoClaves.calculada;
        });
      } catch (e) {
        if (!mounted || id != _solicitudClaves) return;
        setState(() {
          _claves = _EstadoClaves.error;
          _errorClaves = e.toString();
        });
      }
    });
  }

  void _reintentarClaves() {
    _firmaActual = '';
    _alCambiarOrigenClaves();
  }

  /// Código postal: consulta automática a SEPOMEX al completar 5 dígitos.
  Future<void> _alCambiarCp({bool forzar = false}) async {
    final codigo = _form['codigoPostal'] ?? '';
    if (!forzar && codigo == _cpConsultado) return;
    _cpConsultado = codigo;
    setState(() {
      for (final c in ['estado', 'municipio', 'ciudad', 'localidad', 'colonia']) {
        _asignar(c, '');
      }
      _colonias = [];
      _mensajeCp = null;
      _solicitudMunicipios++;
      _municipios = [];
      _estadoMunicipios = _EstadoMunicipios.inactivo;
      _cp = RegExp(r'^\d{5}$').hasMatch(codigo) ? _EstadoCp.consultando : _EstadoCp.inactivo;
    });
    if (_cp != _EstadoCp.consultando) return;
    try {
      final r = await widget.controller.apiService.consultarCodigoPostal(codigo);
      if (!mounted || _cpConsultado != codigo) return;
      setState(() {
        _asignar('estado', r.estado);
        _asignar('municipio', r.municipio);
        _asignar('ciudad', r.ciudad);
        _asignar('localidad', r.ciudad);
        _colonias = r.colonias;
        if (r.colonias.length == 1) _asignar('colonia', r.colonias.first);
        _fuenteCp = r.fuente;
        _cp = _EstadoCp.encontrado;
      });
    } catch (e) {
      if (!mounted || _cpConsultado != codigo) return;
      setState(() {
        _mensajeCp = e.toString();
        _cp = (e is ApiException && e.statusCode == 404) ? _EstadoCp.noExiste : _EstadoCp.manual;
      });
    }
  }

  bool get _correoActual => _correoVerificado == normalizarCorreo(_form['correo'] ?? '');
  bool get _correoRegistrado => _correoEstado == _EstadoCorreo.registrado && _correoActual;
  bool get _verificandoCorreo => _correoEstado == _EstadoCorreo.consultando && _correoActual;

  /// Debounce corto y consulta al backend; un resultado anterior nunca se aplica a otro correo.
  void _alCambiarCorreo() {
    _debounceCorreo?.cancel();
    final solicitud = ++_solicitudCorreo;
    final correo = normalizarCorreo(_form['correo'] ?? '');
    if (validarCampo('correo', _form, _ctx) != null) {
      setState(() {
        _correoEstado = _EstadoCorreo.inactivo;
        _correoVerificado = '';
      });
      return;
    }
    setState(() {
      _correoEstado = _EstadoCorreo.consultando;
      _correoVerificado = correo;
    });
    _debounceCorreo = Timer(const Duration(milliseconds: 400), () async {
      try {
        final disponible = await widget.controller.apiService.correoDisponible(correo);
        if (!mounted || solicitud != _solicitudCorreo) return;
        setState(() => _correoEstado = disponible ? _EstadoCorreo.disponible : _EstadoCorreo.registrado);
      } catch (_) {
        // Sin respuesta no se bloquea: el backend vuelve a validar el correo al registrar.
        if (!mounted || solicitud != _solicitudCorreo) return;
        setState(() => _correoEstado = _EstadoCorreo.error);
      }
    });
  }

  // ───────────────── Validación por etapa ─────────────────

  String? _errorExtra(String campo) {
    if (campo == 'codigoPostal' && _cp == _EstadoCp.noExiste) return _mensajeCp;
    if (campo == 'correo' && _correoRegistrado) return mensajeCorreoRegistrado;
    if (campo == 'curp' && _claves == _EstadoClaves.error) return _errorClaves;
    final curp = _form['curp'] ?? '';
    final rfc = _form['rfc'] ?? '';
    if (_clavesEditadas && campo == 'curp' && _curpCalculada != null && curp.length == 18 &&
        curp.substring(0, 16) != _curpCalculada!.substring(0, 16)) {
      return 'Solo puedes modificar las posiciones 17 y 18 (homoclave y dígito asignados por RENAPO).';
    }
    if (_clavesEditadas && campo == 'rfc' && _rfcCalculado != null && rfc.length == 13 &&
        rfc.substring(0, 10) != _rfcCalculado!.substring(0, 10)) {
      return 'Solo puedes modificar la homoclave del RFC (últimos 3 caracteres).';
    }
    return null;
  }

  String? _errorDe(String campo) {
    if (_erroresServidor[campo] != null) return _erroresServidor[campo];
    // El correo duplicado se marca en cuanto se detecta
    if (campo == 'correo' && _correoRegistrado) return mensajeCorreoRegistrado;
    if (!_tocados.contains(campo) && !_etapasIntentadas.contains(etapaDeCampo(campo))) return null;
    return _errorExtra(campo) ?? validarCampo(campo, _form, _ctx);
  }

  Map<String, String> _erroresEtapa(int etapa) {
    final errores = validarEtapa(etapa, _form, _ctx);
    for (final campo in CamposRegistro.porEtapa[etapa] ?? const <String>[]) {
      final extra = _errorExtra(campo);
      if (extra != null) errores.putIfAbsent(campo, () => extra);
    }
    if (etapa == 1 && _claves != _EstadoClaves.calculada) {
      errores.putIfAbsent('curp', () => 'La CURP y el RFC deben calcularse antes de continuar.');
    }
    return errores;
  }

  bool _consultaEnCurso(int etapa) =>
      (etapa == 1 && (_claves == _EstadoClaves.calculando || _verificandoCorreo)) ||
      (etapa == 2 && _cp == _EstadoCp.consultando);

  void _continuar() {
    setState(() => _etapasIntentadas.add(_etapa));
    if (_consultaEnCurso(_etapa)) return;
    if (_erroresEtapa(_etapa).isNotEmpty) return;
    setState(() => _etapa = (_etapa + 1).clamp(1, 5));
  }

  void _regresar() => setState(() => _etapa = (_etapa - 1).clamp(1, 5));

  Profesion? get _profesion {
    for (final p in _profesiones) {
      if (p.clave == _form['profesionClave']) return p;
    }
    return null;
  }

  Future<void> _enviar() async {
    if (_enviando || _consultaEnCurso(1) || _consultaEnCurso(2)) return;
    setState(() => _errorGeneral = null);
    for (final etapa in [1, 2, 3, 4]) {
      if (_erroresEtapa(etapa).isNotEmpty) {
        setState(() {
          _etapasIntentadas.addAll([1, 2, 3, 4]);
          _etapa = etapa;
          _errorGeneral = 'Hay datos pendientes de corregir. Revisa los campos marcados en rojo.';
        });
        return;
      }
    }
    setState(() => _enviando = true);
    try {
      final r = await widget.controller.apiService
          .registrar(construirSolicitudRegistro(_form, _profesion?.nombre ?? ''));
      if (mounted) setState(() => _resultado = r);
    } catch (e) {
      final mensaje = e.toString();
      final errores = erroresDesdeBackend(mensaje);
      if (!mounted) return;
      setState(() {
        _erroresServidor = errores;
        if (errores.isNotEmpty) {
          _etapa = etapaDeCampo(errores.keys.first);
          _errorGeneral = mensaje.startsWith('Datos no validos')
              ? 'El servidor rechazó algunos datos. Revisa los campos marcados en rojo.'
              : mensaje;
        } else {
          _errorGeneral = mensaje;
        }
      });
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  // ───────────────── Widgets de formulario ─────────────────

  Widget _texto(String campo, String etiqueta,
      {String? ayuda,
      bool obligatorio = true,
      TextInputType? teclado,
      int? maxLength,
      bool readOnly = false,
      bool password = false,
      List<TextInputFormatter>? formatters,
      TextCapitalization mayusculas = TextCapitalization.none,
      Widget? sufijo}) {
    if (password) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: CampoContrasena(
          campoKey: campo,
          controller: _ctrl[campo],
          etiqueta: obligatorio ? '$etiqueta *' : etiqueta,
          ayuda: ayuda,
          error: _errorDe(campo),
          maxLength: maxLength,
          onChanged: (v) => _actualizar(campo, v),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: _ctrl[campo],
        readOnly: readOnly,
        keyboardType: teclado,
        maxLength: maxLength,
        inputFormatters: formatters,
        textCapitalization: mayusculas,
        onChanged: (v) => _actualizar(campo, v),
        decoration: InputDecoration(
          labelText: obligatorio ? '$etiqueta *' : etiqueta,
          helperText: ayuda,
          errorText: _errorDe(campo),
          errorMaxLines: 3,
          counterText: '',
          filled: readOnly,
          suffixIcon: sufijo,
        ),
      ),
    );
  }

  Widget _selector(String campo, String etiqueta, List<DropdownMenuItem<String>> opciones,
      {String? ayuda, ValueChanged<String>? alCambiar}) {
    final valor = (_form[campo] ?? '').isEmpty ? null : _form[campo];
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DropdownButtonFormField<String>(
        isExpanded: true,
        value: opciones.any((o) => o.value == valor) ? valor : null,
        items: opciones,
        onChanged: opciones.isEmpty
            ? null
            : (v) => alCambiar != null ? alCambiar(v ?? '') : _actualizar(campo, v ?? '', desdeControlador: false),
        decoration: InputDecoration(labelText: '$etiqueta *', helperText: ayuda, errorText: _errorDe(campo), errorMaxLines: 3),
      ),
    );
  }

  Widget _avisoCatalogos() {
    if (_cargandoCatalogos) {
      return const Padding(
        padding: EdgeInsets.only(bottom: 12),
        child: Row(children: [
          SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
          SizedBox(width: 8),
          Text('Cargando catálogos...'),
        ]),
      );
    }
    if (_errorCatalogos != null) {
      return _alerta(_errorCatalogos!, error: true, accion: TextButton(onPressed: _cargarCatalogos, child: const Text('Reintentar')));
    }
    return const SizedBox.shrink();
  }

  Widget _alerta(String texto, {bool error = false, Color? fondo, Color? color, Widget? accion}) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: fondo ?? (error ? AppColors.dangerBg : AppColors.lightBlue),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(texto, style: TextStyle(color: color ?? (error ? AppColors.danger : AppColors.navy), fontSize: 13)),
        if (accion != null) accion,
      ]),
    );
  }

  Future<void> _elegirFecha() async {
    final hoy = DateTime.now();
    final actual = DateTime.tryParse(_form['fechaNacimiento'] ?? '');
    final f = await showDatePicker(
      context: context,
      initialDate: actual ?? DateTime(hoy.year - 25, hoy.month, hoy.day),
      firstDate: DateTime(hoy.year - 120),
      lastDate: hoy,
      helpText: 'Fecha de nacimiento',
    );
    if (f == null) return;
    final iso = '${f.year.toString().padLeft(4, '0')}-${f.month.toString().padLeft(2, '0')}-${f.day.toString().padLeft(2, '0')}';
    _actualizar('fechaNacimiento', iso, desdeControlador: false);
  }

  // ───────────────── Etapas ─────────────────

  Widget _etapa1() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _avisoCatalogos(),
      _texto('nombre', 'Nombre', ayuda: '3 a 62 letras', maxLength: 62, mayusculas: TextCapitalization.words),
      _texto('segundoNombre', 'Segundo nombre', obligatorio: false, ayuda: 'Opcional', maxLength: 62, mayusculas: TextCapitalization.words),
      _texto('apellidoPaterno', 'Primer apellido', maxLength: 62, mayusculas: TextCapitalization.words),
      _texto('apellidoMaterno', 'Segundo apellido', maxLength: 62, mayusculas: TextCapitalization.words),
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: InkWell(
          onTap: _elegirFecha,
          child: InputDecorator(
            decoration: InputDecoration(
              labelText: 'Fecha de nacimiento *',
              errorText: _errorDe('fechaNacimiento'),
              suffixIcon: const Icon(Icons.calendar_today),
            ),
            child: Text((_form['fechaNacimiento'] ?? '').isEmpty ? 'Selecciona...' : _form['fechaNacimiento']!),
          ),
        ),
      ),
      _selector('sexo', 'Sexo', const [
        DropdownMenuItem(value: 'F', child: Text('Mujer')),
        DropdownMenuItem(value: 'M', child: Text('Hombre')),
        DropdownMenuItem(value: 'X', child: Text('No binario (X)')),
      ]),
      _selector('entidadNacimiento', 'Entidad de nacimiento',
          _entidades.map((e) => DropdownMenuItem(value: e.clave, child: Text(e.nombre))).toList()),
      _selector('estadoCivil', 'Estado civil',
          _estadosCiviles.map((e) => DropdownMenuItem(value: e.clave, child: Text(e.nombre))).toList()),
      _texto('correo', 'Correo electrónico',
          ayuda: _verificandoCorreo
              ? 'Verificando si el correo ya está registrado...'
              : _correoEstado == _EstadoCorreo.disponible && _correoActual
                  ? 'Correo disponible. Con él iniciarás sesión'
                  : _correoEstado == _EstadoCorreo.error && _correoActual
                      ? 'No se pudo verificar el correo ahora; se validará al registrar.'
                      : 'Con él iniciarás sesión',
          teclado: TextInputType.emailAddress,
          maxLength: 100,
          sufijo: _verificandoCorreo
              ? const Padding(
                  key: Key('verificando-correo'),
                  padding: EdgeInsets.all(14),
                  child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                )
              : _correoEstado == _EstadoCorreo.disponible && _correoActual
                  ? const Icon(Icons.check_circle, color: AppColors.success, key: Key('correo-disponible'))
                  : _correoEstado == _EstadoCorreo.error && _correoActual
                      ? IconButton(
                          tooltip: 'Verificar de nuevo',
                          icon: const Icon(Icons.refresh),
                          onPressed: _alCambiarCorreo,
                        )
                      : null),
      _texto('telefonoMovil', 'Teléfono móvil', ayuda: '10 dígitos', teclado: TextInputType.phone, maxLength: 10,
          formatters: [FilteringTextInputFormatter.digitsOnly]),
      const SizedBox(height: 4),
      const Text('CURP y RFC', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: AppColors.navy)),
      const SizedBox(height: 8),
      if (_claves == _EstadoClaves.pendiente)
        const Text('Se calcularán automáticamente cuando nombre, apellidos, fecha de nacimiento, sexo y entidad sean válidos.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5)),
      if (_claves == _EstadoClaves.calculando)
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 6),
          child: Row(children: [
            SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
            SizedBox(width: 8),
            Text('Calculando CURP y RFC...'),
          ]),
        ),
      if (_claves == _EstadoClaves.error)
        _alerta(_errorClaves ?? 'No fue posible calcular la CURP y el RFC.', error: true,
            accion: TextButton(onPressed: _reintentarClaves, child: const Text('Reintentar'))),
      const SizedBox(height: 8),
      _texto('curp', 'CURP', readOnly: !_clavesEditadas, maxLength: 18, mayusculas: TextCapitalization.characters),
      _texto('rfc', 'RFC', readOnly: !_clavesEditadas, maxLength: 13, mayusculas: TextCapitalization.characters),
      if (_claves == _EstadoClaves.calculada)
        _alerta(
          '${_clavesEditadas ? 'MODIFICADA POR EL USUARIO · NO VALIDADA' : 'CALCULADA POR ALGORITMO · NO OFICIAL'}\n'
          '${_advertenciaClaves ?? ''} No existe conexión con un servicio oficial de RENAPO o del SAT, '
          'por lo que estas claves nunca se presentan como validadas.',
          fondo: AppColors.warningBg,
          color: AppColors.warning,
          accion: _clavesEditadas
              ? null
              : TextButton.icon(
                  onPressed: () => setState(() => _clavesEditadas = true),
                  icon: const Icon(Icons.edit, size: 16),
                  label: const Text('Mi homoclave oficial es distinta'),
                ),
        ),
    ]);
  }

  Widget _etapa2() {
    final manual = _cp == _EstadoCp.manual;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _texto('codigoPostal', 'Código postal',
          ayuda: _cp == _EstadoCp.encontrado ? 'Fuente: $_fuenteCp' : '5 dígitos; se consulta automáticamente',
          teclado: TextInputType.number,
          maxLength: 5,
          formatters: [FilteringTextInputFormatter.digitsOnly]),
      if (_cp == _EstadoCp.consultando)
        const Padding(
          padding: EdgeInsets.only(bottom: 12),
          child: Row(children: [
            SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
            SizedBox(width: 8),
            Expanded(child: Text('Consultando el catálogo de códigos postales de SEPOMEX...')),
          ]),
        ),
      if (manual)
        _alerta(
          'No fue posible consultar el código postal: $_mensajeCp'
          '${(_mensajeCp ?? '').toLowerCase().contains('seleccione el estado') ? '' : ' Conserva tu código postal y selecciona el estado y el municipio de la lista.'}',
          fondo: AppColors.warningBg,
          color: AppColors.warning,
          accion: TextButton(onPressed: () => _alCambiarCp(forzar: true), child: const Text('Reintentar consulta')),
        ),
      if (manual && _estadosDomicilio.isNotEmpty)
        _selector('estado', 'Estado',
            _estadosDomicilio.map((e) => DropdownMenuItem(value: e.nombre, child: Text(e.nombre))).toList(),
            alCambiar: _alCambiarEstadoDomicilio)
      else
        _texto('estado', 'Estado', readOnly: !manual),
      if (manual && _estadoMunicipios != _EstadoMunicipios.error)
        _selector(
          'municipio',
          'Municipio o alcaldía',
          _municipios.map((m) => DropdownMenuItem(value: m, child: Text(m, overflow: TextOverflow.ellipsis))).toList(),
          ayuda: _estadoMunicipios == _EstadoMunicipios.cargando
              ? 'Cargando municipios...'
              : (_form['estado'] ?? '').isEmpty
                  ? 'Primero selecciona el estado'
                  : null,
        )
      else ...[
        _texto('municipio', 'Municipio o alcaldía',
            readOnly: !manual,
            ayuda: manual ? '${_mensajeMunicipios ?? 'No fue posible cargar los municipios.'} Escribe el municipio.' : null),
        if (manual)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: () => _alCambiarEstadoDomicilio(_form['estado'] ?? ''),
              icon: const Icon(Icons.refresh, size: 16),
              label: const Text('Reintentar municipios'),
            ),
          ),
      ],
      if (_cp == _EstadoCp.encontrado && _colonias.length > 1)
        _selector('colonia', 'Colonia', _colonias.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
            ayuda: '${_colonias.length} colonias para este CP')
      else
        _texto('colonia', 'Colonia', readOnly: !manual),
      _texto('ciudad', 'Ciudad', obligatorio: false, readOnly: !manual),
      _texto('localidad', 'Localidad', obligatorio: false, ayuda: 'SEPOMEX no publica localidad; se propone la ciudad', maxLength: 255),
      _texto('calle', 'Calle', maxLength: 255),
      _texto('numeroExterior', 'Número exterior', maxLength: 20),
      _texto('numeroInterior', 'Número interior', obligatorio: false, ayuda: 'Opcional', maxLength: 20),
    ]);
  }

  Widget _etapa3() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _avisoCatalogos(),
      _selector(
        'profesionClave',
        'Profesión u ocupación',
        _profesiones
            .map((p) => DropdownMenuItem(value: p.clave, child: Text(p.nombre, maxLines: 2, overflow: TextOverflow.ellipsis)))
            .toList(),
        ayuda: 'Catálogo INEGI · SINCO 2019',
      ),
      _texto('empresa', 'Empresa o lugar de trabajo', maxLength: 100),
      _selector('rangoSalarialClave', 'Rango salarial mensual',
          _rangos.map((r) => DropdownMenuItem(value: r.clave, child: Text(r.descripcion))).toList()),
      _texto('ingresoMensual', 'Ingreso mensual (MXN)',
          ayuda: 'Debe estar dentro del rango elegido',
          teclado: const TextInputType.numberWithOptions(decimal: true),
          formatters: [FilteringTextInputFormatter.allow(RegExp(r'[\d.]'))]),
    ]);
  }

  Widget _etapa4() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _texto('username', 'Nombre de usuario', ayuda: '4 a 50 caracteres, sin espacios', maxLength: 50),
      _texto('password', 'Contraseña',
          ayuda: 'Mínimo 8 caracteres (recomendado 12+), con mayúscula, minúscula, número y carácter especial',
          password: true,
          maxLength: 100),
      IndicadorFortaleza(password: _form['password'] ?? '', datosPersonales: datosPersonalesContrasena(_form)),
      _texto('confirmacionPassword', 'Confirmar contraseña', password: true, maxLength: 100),
    ]);
  }

  Widget _seccionResumen(int etapa, String titulo, List<List<String>> filas) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(titulo, style: const TextStyle(fontWeight: FontWeight.w800))),
            TextButton.icon(onPressed: () => setState(() => _etapa = etapa), icon: const Icon(Icons.edit, size: 16), label: const Text('Editar')),
          ]),
          ...filas.map((f) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  SizedBox(width: 130, child: Text(f[0], style: const TextStyle(color: AppColors.textSecondary, fontSize: 13))),
                  Expanded(child: Text(f[1], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13))),
                ]),
              )),
        ]),
      ),
    );
  }

  Widget _etapa5() {
    String nombreDe(List<OpcionCatalogo> l, String clave) =>
        l.firstWhere((e) => e.clave == clave, orElse: () => OpcionCatalogo(clave: clave, nombre: clave)).nombre;
    final rango = _rangos.where((r) => r.clave == _form['rangoSalarialClave']);
    final sexo = {'F': 'Mujer', 'M': 'Hombre', 'X': 'No binario (X)'}[_form['sexo']] ?? '';
    final etiquetaClave = _clavesEditadas ? 'modificada, no validada' : 'calculada, no oficial';
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _seccionResumen(1, 'Datos personales', [
        ['Nombre', [_form['nombre'], _form['segundoNombre'], _form['apellidoPaterno'], _form['apellidoMaterno']].where((e) => (e ?? '').isNotEmpty).join(' ')],
        ['Nacimiento', _form['fechaNacimiento']!],
        ['Sexo', sexo],
        ['Entidad', nombreDe(_entidades, _form['entidadNacimiento']!)],
        ['Estado civil', _form['estadoCivil']!],
        ['Correo', _form['correo']!],
        ['Teléfono', _form['telefonoMovil']!],
        ['CURP', '${_form['curp']} ($etiquetaClave)'],
        ['RFC', '${_form['rfc']} ($etiquetaClave)'],
      ]),
      _seccionResumen(2, 'Domicilio', [
        ['Calle y número', '${_form['calle']} ${_form['numeroExterior']}${(_form['numeroInterior'] ?? '').isNotEmpty ? ' int. ${_form['numeroInterior']}' : ''}'],
        ['Colonia', _form['colonia']!],
        ['Código postal', _form['codigoPostal']!],
        ['Municipio / Estado', '${_form['municipio']}, ${_form['estado']}'],
      ]),
      _seccionResumen(3, 'Información laboral', [
        ['Profesión', _profesion?.nombre ?? '—'],
        ['Empresa', _form['empresa']!],
        ['Rango salarial', rango.isEmpty ? '—' : rango.first.descripcion],
        ['Ingreso mensual', AppFormatters.formatCurrency(double.tryParse(_form['ingresoMensual'] ?? '') ?? 0)],
      ]),
      _seccionResumen(4, 'Credenciales', [
        ['Usuario', _form['username']!],
        ['Contraseña', '••••••••'],
      ]),
      const Padding(
        padding: EdgeInsets.symmetric(vertical: 8),
        child: Text('Al confirmar se creará tu cuenta bancaria con el saldo inicial vigente y podrás iniciar sesión con tu correo.',
            style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5)),
      ),
    ]);
  }

  Widget _exito(RegistroResultado r) {
    return Scaffold(
      appBar: AppBar(title: const Text('Registro completado')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        const Icon(Icons.check_circle, color: AppColors.success, size: 64),
        const SizedBox(height: 12),
        Text(r.mensaje, textAlign: TextAlign.center, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Usuario: ${r.username}'),
              Text('Correo para iniciar sesión: ${(_form['correo'] ?? '').trim().toLowerCase()}'),
              Text('Número de cuenta: ${r.numeroCuenta ?? '—'}'),
              Text('Saldo inicial: ${AppFormatters.formatCurrency(r.saldoInicial, currency: r.moneda)}'),
              Text('CURP: ${r.curp}'),
              Text('RFC: ${r.rfc}'),
            ]),
          ),
        ),
        if (!r.clavesValidadasOficialmente)
          _alerta('La CURP y el RFC registrados fueron calculados por algoritmo y no han sido validados por RENAPO ni por el SAT.',
              fondo: AppColors.warningBg, color: AppColors.warning),
        const SizedBox(height: 8),
        ElevatedButton(onPressed: () => Navigator.pop(context), child: const Text('Iniciar sesión')),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_resultado != null) return _exito(_resultado!);
    final enCurso = _consultaEnCurso(_etapa);
    return Scaffold(
      appBar: AppBar(title: const Text('Registro de cliente')),
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 6),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Etapa $_etapa de 5 · ${_titulos[_etapa - 1]}',
                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.navy)),
              const SizedBox(height: 8),
              LinearProgressIndicator(value: _etapa / 5, minHeight: 6, borderRadius: BorderRadius.circular(6)),
            ]),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 20),
              children: [
                if (_errorGeneral != null) _alerta(_errorGeneral!, error: true),
                if (_etapa == 1) _etapa1(),
                if (_etapa == 2) _etapa2(),
                if (_etapa == 3) _etapa3(),
                if (_etapa == 4) _etapa4(),
                if (_etapa == 5) _etapa5(),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 14),
            child: Row(children: [
              if (_etapa > 1)
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _enviando ? null : _regresar,
                    icon: const Icon(Icons.arrow_back),
                    label: const Text('Regresar'),
                  ),
                ),
              if (_etapa > 1) const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: (_enviando || enCurso) ? null : (_etapa < 5 ? _continuar : _enviar),
                  icon: (_enviando || enCurso)
                      ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                      : Icon(_etapa < 5 ? Icons.arrow_forward : Icons.person_add),
                  label: Text(_enviando
                      ? 'Registrando...'
                      : enCurso
                          ? 'Esperando consulta...'
                          : (_etapa < 5 ? 'Continuar' : 'Confirmar registro')),
                ),
              ),
            ]),
          ),
        ]),
      ),
    );
  }
}
