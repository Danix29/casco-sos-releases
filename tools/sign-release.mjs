#!/usr/bin/env node
// Firma sin conexión una publicación: version.json (v1 o v2) + APK -> version.json v2.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarClavePublica, ejecutar, leerOpciones } from './lib/cli.mjs';
import { CAMPO_FIRMA, CONTEXTO, ESQUEMA, comprobarApk, comprobarFirma, leerFicha, medirArchivo, mensajeCanonico } from './lib/ficha.mjs';

const USO = `Uso: node sign-release.mjs --ficha version.json --apk CascoSOS-debug.apk --clave-privada <PEM cifrado>
     --clave-publica <PEM o 64 hex> --salida <version.json firmado>
     [--pass-env VARIABLE]   lee la contraseña de una variable de entorno en vez de pedirla

Necesita OpenSSL 3.5 o posterior. Si no está en el PATH, indica su ruta en la variable OPENSSL.`;

const RAIZ = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..'));

function comprobarClavePrivada(ruta) {
  const dentro = relative(RAIZ, realpathSync(ruta));
  if (!dentro.startsWith('..') && !isAbsolute(dentro)) throw new Error('la clave privada está dentro del repositorio: guárdala fuera');
  if (!readFileSync(ruta, 'utf8').includes('-----BEGIN ENCRYPTED PRIVATE KEY-----')) throw new Error('la clave privada no está cifrada con contraseña');
}

function firmar(mensaje, clavePrivada, variable) {
  const tmp = mkdtempSync(join(tmpdir(), 'casco-ota-'));
  try {
    const entrada = join(tmp, 'mensaje'), salida = join(tmp, 'firma');
    writeFileSync(entrada, mensaje);
    const r = spawnSync(process.env.OPENSSL || 'openssl', [
      'pkeyutl', '-sign', '-rawin', '-inkey', clavePrivada, '-in', entrada, '-out', salida,
      '-pkeyopt', `context-string:${CONTEXTO}`, ...(variable ? ['-passin', `env:${variable}`] : []),
    ], { stdio: 'inherit' });
    if (r.error) throw new Error(`no se pudo ejecutar OpenSSL: ${r.error.message}`);
    if (r.status !== 0) throw new Error('OpenSSL no pudo firmar (¿contraseña incorrecta o versión anterior a la 3.5?)');
    return readFileSync(salida);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

await ejecutar(USO, async () => {
  const o = leerOpciones(['ficha', 'apk', 'clave-privada', 'clave-publica', 'salida'], ['pass-env']);
  const clavePublica = cargarClavePublica(o['clave-publica']);
  comprobarClavePrivada(o['clave-privada']);

  const { [CAMPO_FIRMA]: _anterior, esquema: _esquema, ...datos } = leerFicha(readFileSync(o.ficha, 'utf8'));
  comprobarApk(datos, await medirArchivo(o.apk));       // no se firma una ficha que no describe este APK

  const firma = firmar(mensajeCanonico(datos), o['clave-privada'], o['pass-env']);
  const ficha = { ...datos, esquema: ESQUEMA, [CAMPO_FIRMA]: firma.toString('base64') };
  comprobarFirma(ficha, clavePublica);                  // con otra implementación, y detecta una pareja de claves equivocada
  mkdirSync(dirname(o.salida), { recursive: true });
  writeFileSync(o.salida, `${JSON.stringify(ficha, null, 2)}\n`);
  console.log(`Firmada: Casco SOS ${ficha.version} (código ${ficha.codigo}) -> ${o.salida}`);
});
