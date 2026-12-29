// Formato de version.json v2: validación, mensaje canónico y verificación. Ver ../ESPECIFICACION.md
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';

export const ESQUEMA = 2;
export const CONTEXTO = 'casco-sos-ota-v1';
export const ARCHIVO = 'CascoSOS-debug.apk';
export const CAMPO_FIRMA = 'slh_dsa_sha2_128s_sig';
export const BYTES_FIRMA = 7856;
export const BYTES_CLAVE = 32;
const MAXIMO_APK = 200 * 1024 * 1024;       // el mismo límite que aplica la app

const entero = (min, max) => (v) => Number.isSafeInteger(v) && v >= min && v <= max;
const texto = (re) => (v) => typeof v === 'string' && re.test(v);

// El orden de esta tabla es el del mensaje canónico: cambiarlo invalida las firmas.
const CAMPOS = {
  version: texto(/^[0-9A-Za-z.+-]{1,20}$/),
  codigo: entero(1, 2_100_000_000),
  archivo: (v) => v === ARCHIVO,
  tamano: entero(1, MAXIMO_APK),
  sha256: texto(/^[0-9a-f]{64}$/),
  fecha: texto(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/),
};

/** La publicación no se puede dar por buena. */
export class ErrorVerificacion extends Error {}
const exigir = (condicion, mensaje) => { if (!condicion) throw new ErrorVerificacion(mensaje); };

/** Lee el JSON y comprueba los campos comunes a v1 y v2. */
export function leerFicha(json) {
  let ficha;
  try { ficha = JSON.parse(json.replace(/^\uFEFF/, '')); } catch { throw new ErrorVerificacion('la ficha no es JSON válido'); }
  exigir(ficha !== null && typeof ficha === 'object' && !Array.isArray(ficha), 'la ficha no es un objeto JSON');
  const admitidos = [...Object.keys(CAMPOS), 'esquema', CAMPO_FIRMA];
  for (const campo of Object.keys(ficha)) exigir(admitidos.includes(campo), `campo no admitido: ${campo}`);
  // JSON.parse se queda con el último valor repetido; otro lector podría quedarse con el primero
  const claves = json.match(/"(?:[^"\\]|\\.)*"\s*:/g) ?? [];
  exigir(claves.length === Object.keys(ficha).length, 'la ficha tiene campos repetidos');
  for (const [campo, valido] of Object.entries(CAMPOS)) exigir(valido(ficha[campo]), `campo ausente o no válido: ${campo}`);
  return ficha;
}

/** Bytes que se firman: una línea «campo=valor» por campo, en orden fijo, cada una acabada en LF. */
export function mensajeCanonico(ficha) {
  const lineas = [`esquema=${ESQUEMA}`, ...Object.keys(CAMPOS).map((campo) => `${campo}=${ficha[campo]}`)];
  return new TextEncoder().encode(`${lineas.join('\n')}\n`);
}

/** Tamaño y SHA-256 de un archivo, sin cargarlo entero en memoria. */
export async function medirArchivo(ruta) {
  const hash = createHash('sha256');
  let tamano = 0;
  for await (const trozo of createReadStream(ruta)) { hash.update(trozo); tamano += trozo.length; }
  return { tamano, sha256: hash.digest('hex') };
}

export function comprobarApk(ficha, medida) {
  exigir(medida.tamano === ficha.tamano, `el APK ocupa ${medida.tamano} bytes y la ficha dice ${ficha.tamano}`);
  exigir(medida.sha256 === ficha.sha256, 'el SHA-256 del APK no coincide con el de la ficha');
}

/** Comprueba que [ficha] es v2 y que su firma corresponde a [clavePublica] (32 bytes). */
export function comprobarFirma(ficha, clavePublica) {
  exigir(ficha.esquema === ESQUEMA && ficha[CAMPO_FIRMA] !== undefined, 'la ficha no está firmada (no es version.json v2)');
  const b64 = ficha[CAMPO_FIRMA];
  const firma = typeof b64 === 'string' ? Buffer.from(b64, 'base64') : Buffer.alloc(0);
  exigir(firma.length === BYTES_FIRMA && firma.toString('base64') === b64, 'la firma no tiene el formato correcto');
  const valida = slh_dsa_sha2_128s.verify(firma, mensajeCanonico(ficha), clavePublica, { context: new TextEncoder().encode(CONTEXTO) });
  exigir(valida, 'la firma SLH-DSA-SHA2-128s no es válida para esta clave y esta ficha');
}

// SubjectPublicKeyInfo de id-slh-dsa-sha2-128s (2.16.840.1.101.3.4.3.20): cabecera fija y 32 bytes de clave
const CABECERA_SPKI = Buffer.from('3030300b0609608648016503040314032100', 'hex');

/** Clave pública desde 64 dígitos hexadecimales o desde un PEM. */
export function leerClavePublica(contenido) {
  const t = contenido.trim();
  if (/^[0-9a-f]{64}$/i.test(t)) return new Uint8Array(Buffer.from(t, 'hex'));
  const pem = /^-----BEGIN PUBLIC KEY-----([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----$/.exec(t);
  const der = pem ? Buffer.from(pem[1], 'base64') : Buffer.alloc(0);
  const correcta = der.length === CABECERA_SPKI.length + BYTES_CLAVE && der.subarray(0, CABECERA_SPKI.length).equals(CABECERA_SPKI);
  if (!correcta) throw new Error('la clave pública no es SLH-DSA-SHA2-128s (se espera un PEM o 64 dígitos hexadecimales)');
  return new Uint8Array(der.subarray(CABECERA_SPKI.length));
}
