import { parseArgs } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { ErrorVerificacion, leerClavePublica } from './ficha.mjs';

/** Opciones «--nombre valor». Las que no están en [opcionales] son obligatorias. */
export function leerOpciones(nombres, opcionales = []) {
  const { values } = parseArgs({ options: Object.fromEntries([...nombres, ...opcionales].map((n) => [n, { type: 'string' }])) });
  const faltan = nombres.filter((n) => !values[n]);
  if (faltan.length) throw new Error(`faltan opciones: ${faltan.map((n) => `--${n}`).join(', ')}`);
  return values;
}

export const cargarClavePublica = (valor) => leerClavePublica(existsSync(valor) ? readFileSync(valor, 'utf8') : valor);

/** Ejecuta el programa. Salida: 0 correcto, 1 publicación rechazada, 2 error de uso o del entorno. */
export async function ejecutar(uso, principal) {
  try { await principal(); } catch (e) {
    const rechazada = e instanceof ErrorVerificacion;
    console.error(rechazada ? `RECHAZADA: ${e.message}` : `Error: ${e.message}\n\n${uso}`);
    process.exitCode = rechazada ? 1 : 2;
  }
}
