// Política de contraseñas de GESTO PAGO (espejo de PoliticaContrasena.java y de web/src/utils/passwordPolicy.ts).
// Solo da retroalimentación en tiempo real: el backend es la autoridad final y vuelve a validar.

const int longitudMinimaContrasena = 8;
const int longitudRecomendadaContrasena = 12;
const int longitudMaximaContrasena = 100;

enum NivelFortaleza { debil, media, fuerte }

class RequisitoContrasena {
  final String id;
  final String texto;
  final bool cumple;
  const RequisitoContrasena(this.id, this.texto, this.cumple);
}

class EvaluacionContrasena {
  final NivelFortaleza nivel;
  final List<RequisitoContrasena> requisitos;
  const EvaluacionContrasena(this.nivel, this.requisitos);

  List<String> get faltantes => requisitos.where((r) => !r.cumple).map((r) => r.texto).toList();
  bool get valida => faltantes.isEmpty;
  String get etiqueta => const {NivelFortaleza.debil: 'Débil', NivelFortaleza.media: 'Media', NivelFortaleza.fuerte: 'Fuerte'}[nivel]!;
  int get segmentos => nivel.index + 1;
  String? get recomendacion =>
      nivel == NivelFortaleza.media ? 'Para que sea fuerte, usa $longitudRecomendadaContrasena caracteres o más.' : null;
}

const _palabrasComunes = {
  'password', 'passw', 'pass', 'passwd', 'contrasena', 'contrasenia', 'clave', 'secreto', 'secret',
  'qwerty', 'qwertyuiop', 'asdf', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm', 'qwertz', 'azerty',
  'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'abcdefghi',
  'admin', 'administrador', 'administrator', 'root', 'usuario', 'user', 'login', 'welcome', 'bienvenido',
  'hola', 'holamundo', 'iloveyou', 'teamo', 'teamomucho', 'amor', 'amorcito', 'princesa', 'princess',
  'dragon', 'monkey', 'master', 'shadow', 'sunshine', 'football', 'futbol', 'baseball', 'superman',
  'batman', 'pokemon', 'letmein', 'trustno', 'starwars', 'whatever', 'freedom', 'michael', 'jordan',
  'mexico', 'america', 'chivas', 'guadalajara', 'monterrey', 'banco', 'gestopago', 'gestopagos',
  'cambiar', 'changeme', 'default', 'test', 'prueba', 'pruebas', 'demo', 'temporal', 'nueva',
};

const _secuencias = [
  '0123456789', '9876543210', 'abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'poiuytrewq', 'lkjhgfdsa', 'mnbvcxz',
];

const _minimoCaracteresPropios = 4;

const _acentos = {
  'á': 'a', 'à': 'a', 'ä': 'a', 'â': 'a', 'é': 'e', 'è': 'e', 'ë': 'e', 'ê': 'e', 'í': 'i', 'ì': 'i', 'ï': 'i',
  'î': 'i', 'ó': 'o', 'ò': 'o', 'ö': 'o', 'ô': 'o', 'ú': 'u', 'ù': 'u', 'ü': 'u', 'û': 'u', 'ñ': 'n', 'ç': 'c',
};

String _normalizar(String texto) =>
    texto.toLowerCase().split('').map((c) => _acentos[c] ?? c).join();

final _mayuscula = RegExp(r'\p{Lu}', unicode: true);
final _minuscula = RegExp(r'\p{Ll}', unicode: true);
final _digito = RegExp(r'\p{Nd}', unicode: true);
final _letraODigitoOEspacio = RegExp(r'^[\p{L}\p{Nd}\s]$', unicode: true);

bool _esTramoDeSecuencia(String tramo) => _secuencias.any((s) => s.contains(tramo));

/// Mínimo de caracteres que no forman parte de una secuencia (≥3) ni de una palabra común (≥4).
int _caracteresPropios(String texto) {
  final n = texto.length;
  final costo = List<int>.filled(n + 1, 0);
  for (var i = n - 1; i >= 0; i--) {
    costo[i] = 1 + costo[i + 1];
    for (var fin = i + 3; fin <= n; fin++) {
      final tramo = texto.substring(i, fin);
      if (costo[fin] < costo[i] &&
          (_esTramoDeSecuencia(tramo) || (tramo.length >= 4 && _palabrasComunes.contains(tramo)))) {
        costo[i] = costo[fin];
      }
    }
  }
  return costo[0];
}

/// Contraseña común o predecible (misma regla que el backend).
bool esContrasenaPredecible(String password) {
  final normal = _normalizar(password);
  final letras = normal.replaceAll(RegExp('[^a-z]'), '');
  final alfanumerico = normal.replaceAll(RegExp('[^a-z0-9]'), '');
  if (letras.isEmpty || _palabrasComunes.contains(letras)) return true;
  if (alfanumerico.split('').toSet().length <= 2) return true;
  final nucleo = normal.replaceAll(RegExp(r'[^a-z]+$'), '').replaceAll(RegExp(r'^[^a-z]+'), '');
  final desleet = nucleo
      .replaceAll(RegExp('[@4]'), 'a')
      .replaceAll('3', 'e')
      .replaceAll(RegExp('[1!]'), 'i')
      .replaceAll('0', 'o')
      .replaceAll(RegExp(r'[$5]'), 's')
      .replaceAll('7', 't')
      .replaceAll(RegExp('[^a-z]'), '');
  if (_palabrasComunes.contains(desleet)) return true;
  return _caracteresPropios(alfanumerico) < _minimoCaracteresPropios;
}

bool _contieneDatosPersonales(String password, List<String?> datos) {
  final normal = _normalizar(password).replaceAll(RegExp('[^a-z0-9]'), '');
  return datos.any((dato) {
    if (dato == null) return false;
    final local = dato.contains('@') ? dato.substring(0, dato.indexOf('@')) : dato;
    final base = _normalizar(local).replaceAll(RegExp('[^a-z0-9]'), '');
    return base.length >= 4 && normal.contains(base);
  });
}

/// Débil = falta algún requisito (incluye contraseñas comunes o predecibles, aunque sean largas);
/// Media = cumple todo con menos de 12 caracteres; Fuerte = cumple todo con 12 o más.
EvaluacionContrasena evaluarContrasena(String password, [List<String?> datosPersonales = const []]) {
  final v = password;
  final chars = v.runes.map(String.fromCharCode).toList();
  final requisitos = <RequisitoContrasena>[
    RequisitoContrasena('longitud', 'Al menos $longitudMinimaContrasena caracteres (recomendado $longitudRecomendadaContrasena o más)',
        chars.length >= longitudMinimaContrasena),
    RequisitoContrasena('mayuscula', 'Una letra mayúscula', _mayuscula.hasMatch(v)),
    RequisitoContrasena('minuscula', 'Una letra minúscula', _minuscula.hasMatch(v)),
    RequisitoContrasena('numero', 'Un número', _digito.hasMatch(v)),
    RequisitoContrasena('especial', r'Un carácter especial (! @ # $ % & * ?)', chars.any((c) => !_letraODigitoOEspacio.hasMatch(c))),
    RequisitoContrasena('espacios', 'Sin espacios al inicio ni al final', v.isNotEmpty && v.trim() == v),
    RequisitoContrasena('comun', 'No es una contraseña común o predecible', v.isNotEmpty && !esContrasenaPredecible(v)),
    RequisitoContrasena('personal', 'No contiene tu usuario, nombre ni correo',
        v.isNotEmpty && !_contieneDatosPersonales(v, datosPersonales)),
    if (chars.length > longitudMaximaContrasena) const RequisitoContrasena('maxima', 'Máximo $longitudMaximaContrasena caracteres', false),
  ];
  final valida = requisitos.every((r) => r.cumple);
  final nivel = !valida
      ? NivelFortaleza.debil
      : chars.length >= longitudRecomendadaContrasena
          ? NivelFortaleza.fuerte
          : NivelFortaleza.media;
  return EvaluacionContrasena(nivel, requisitos);
}

/// Mensaje de validación del campo (null si es válida).
String? errorContrasena(String password, [List<String?> datosPersonales = const []]) {
  if (password.isEmpty) return 'La contraseña es obligatoria.';
  final faltantes = evaluarContrasena(password, datosPersonales).faltantes;
  return faltantes.isEmpty ? null : 'La contraseña no cumple: ${faltantes.join('; ')}.';
}
