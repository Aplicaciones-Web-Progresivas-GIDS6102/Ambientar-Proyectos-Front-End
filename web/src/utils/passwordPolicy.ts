/**
 * Política de contraseñas de GESTO PAGO (espejo de PoliticaContrasena.java en el backend).
 * Aquí solo se usa para dar retroalimentación en tiempo real: el backend es la autoridad final y vuelve a validar.
 */

export const LONGITUD_MINIMA = 8;
export const LONGITUD_RECOMENDADA = 12;
export const LONGITUD_MAXIMA = 100;

export type NivelFortaleza = 'debil' | 'media' | 'fuerte';

export interface RequisitoContrasena {
  id: 'longitud' | 'mayuscula' | 'minuscula' | 'numero' | 'especial' | 'espacios' | 'comun' | 'personal' | 'maxima';
  texto: string;
  cumple: boolean;
}

export interface EvaluacionContrasena {
  nivel: NivelFortaleza;
  etiqueta: 'Débil' | 'Media' | 'Fuerte';
  /** 1 = débil, 2 = media, 3 = fuerte (segmentos de la barra). */
  segmentos: 1 | 2 | 3;
  requisitos: RequisitoContrasena[];
  faltantes: string[];
  valida: boolean;
  recomendacion?: string;
}

const PALABRAS_COMUNES = new Set([
  'password', 'passw', 'pass', 'passwd', 'contrasena', 'contrasenia', 'clave', 'secreto', 'secret',
  'qwerty', 'qwertyuiop', 'asdf', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm', 'qwertz', 'azerty',
  'abc', 'abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'abcdefghi',
  'admin', 'administrador', 'administrator', 'root', 'usuario', 'user', 'login', 'welcome', 'bienvenido',
  'hola', 'holamundo', 'iloveyou', 'teamo', 'teamomucho', 'amor', 'amorcito', 'princesa', 'princess',
  'dragon', 'monkey', 'master', 'shadow', 'sunshine', 'football', 'futbol', 'baseball', 'superman',
  'batman', 'pokemon', 'letmein', 'trustno', 'starwars', 'whatever', 'freedom', 'michael', 'jordan',
  'mexico', 'america', 'chivas', 'guadalajara', 'monterrey', 'banco', 'gestopago', 'gestopagos',
  'cambiar', 'changeme', 'default', 'test', 'prueba', 'pruebas', 'demo', 'temporal', 'nueva',
]);

const SECUENCIAS = [
  '0123456789', '9876543210', 'abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba',
  'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'poiuytrewq', 'lkjhgfdsa', 'mnbvcxz',
];

const MINIMO_CARACTERES_PROPIOS = 4;

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const esMayuscula = (c: string) => c !== c.toLowerCase() && c === c.toUpperCase();
const esMinuscula = (c: string) => c !== c.toUpperCase() && c === c.toLowerCase();
const esDigito = (c: string) => /\p{Nd}/u.test(c);
const esLetraODigito = (c: string) => /[\p{L}\p{Nd}]/u.test(c);
const esEspacio = (c: string) => /\s/u.test(c);

const esTramoDeSecuencia = (tramo: string) => SECUENCIAS.some((s) => s.includes(tramo));

/** Mínimo de caracteres que no forman parte de una secuencia (≥3) ni de una palabra común (≥4). */
function caracteresPropios(texto: string): number {
  const n = texto.length;
  const costo = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    costo[i] = 1 + costo[i + 1];
    for (let fin = i + 3; fin <= n; fin++) {
      const tramo = texto.slice(i, fin);
      if (costo[fin] < costo[i] && (esTramoDeSecuencia(tramo) || (tramo.length >= 4 && PALABRAS_COMUNES.has(tramo)))) {
        costo[i] = costo[fin];
      }
    }
  }
  return costo[0];
}

/** Contraseña común o predecible (misma regla que el backend). */
export function esPredecible(password: string): boolean {
  const normal = normalizar(password);
  const letras = normal.replace(/[^a-z]/g, '');
  const alfanumerico = normal.replace(/[^a-z0-9]/g, '');
  if (!letras || PALABRAS_COMUNES.has(letras)) return true;
  if (new Set(alfanumerico).size <= 2) return true;
  const nucleo = normal.replace(/[^a-z]+$/, '').replace(/^[^a-z]+/, '');
  const desleet = nucleo
    .replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o')
    .replace(/[$5]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  if (PALABRAS_COMUNES.has(desleet)) return true;
  return caracteresPropios(alfanumerico) < MINIMO_CARACTERES_PROPIOS;
}

function contieneDatosPersonales(password: string, datos: Array<string | undefined | null>): boolean {
  const normal = normalizar(password).replace(/[^a-z0-9]/g, '');
  return datos.some((dato) => {
    if (!dato) return false;
    const local = dato.includes('@') ? dato.slice(0, dato.indexOf('@')) : dato;
    const base = normalizar(local).replace(/[^a-z0-9]/g, '');
    return base.length >= 4 && normal.includes(base);
  });
}

/**
 * Evalúa la contraseña: requisitos cumplidos, faltantes y nivel de fortaleza.
 * Débil = falta algún requisito (incluye contraseñas comunes o predecibles, aunque sean largas);
 * Media = cumple todo pero tiene menos de 12 caracteres; Fuerte = cumple todo y tiene 12 o más.
 */
export function evaluarContrasena(password: string, datosPersonales: Array<string | undefined | null> = []): EvaluacionContrasena {
  const v = password ?? '';
  const chars = Array.from(v);
  const requisitos: RequisitoContrasena[] = [
    { id: 'longitud', texto: `Al menos ${LONGITUD_MINIMA} caracteres (recomendado ${LONGITUD_RECOMENDADA} o más)`, cumple: chars.length >= LONGITUD_MINIMA },
    { id: 'mayuscula', texto: 'Una letra mayúscula', cumple: chars.some(esMayuscula) },
    { id: 'minuscula', texto: 'Una letra minúscula', cumple: chars.some(esMinuscula) },
    { id: 'numero', texto: 'Un número', cumple: chars.some(esDigito) },
    { id: 'especial', texto: 'Un carácter especial (! @ # $ % & * ?)', cumple: chars.some((c) => !esLetraODigito(c) && !esEspacio(c)) },
    { id: 'espacios', texto: 'Sin espacios al inicio ni al final', cumple: v.length > 0 && v.trim() === v },
    { id: 'comun', texto: 'No es una contraseña común o predecible', cumple: v.length > 0 && !esPredecible(v) },
    { id: 'personal', texto: 'No contiene tu usuario, nombre ni correo', cumple: v.length > 0 && !contieneDatosPersonales(v, datosPersonales) },
  ];
  if (chars.length > LONGITUD_MAXIMA) {
    requisitos.push({ id: 'maxima', texto: `Máximo ${LONGITUD_MAXIMA} caracteres`, cumple: false });
  }
  const faltantes = requisitos.filter((r) => !r.cumple).map((r) => r.texto);
  const valida = faltantes.length === 0;
  let nivel: NivelFortaleza = 'debil';
  if (valida) nivel = chars.length >= LONGITUD_RECOMENDADA ? 'fuerte' : 'media';
  const etiquetas = { debil: 'Débil', media: 'Media', fuerte: 'Fuerte' } as const;
  const segmentos = ({ debil: 1, media: 2, fuerte: 3 } as const)[nivel];
  return {
    nivel,
    etiqueta: etiquetas[nivel],
    segmentos,
    requisitos,
    faltantes,
    valida,
    recomendacion: nivel === 'media' ? `Para que sea fuerte, usa ${LONGITUD_RECOMENDADA} caracteres o más.` : undefined,
  };
}

/** Mensaje de validación del campo (undefined si es válida). */
export function errorContrasena(password: string, datosPersonales: Array<string | undefined | null> = []): string | undefined {
  if (!password) return 'La contraseña es obligatoria.';
  const { faltantes } = evaluarContrasena(password, datosPersonales);
  if (faltantes.length === 0) return undefined;
  return `La contraseña no cumple: ${faltantes.join('; ')}.`;
}
