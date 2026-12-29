// Pruebas de extremo a extremo con claves efímeras: OpenSSL firma y noble verifica.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CAMPO_FIRMA, mensajeCanonico } from '../lib/ficha.mjs';

const TOOLS = join(dirname(fileURLToPath(import.meta.url)), '..');
const OPENSSL = process.env.OPENSSL || 'openssl';
const env = { ...process.env, CLAVE_PRUEBA: 'solo-para-pruebas' };
const dir = mkdtempSync(join(tmpdir(), 'casco-ota-test-'));
const r = (n) => join(dir, n);
const APK = Buffer.from('APK de prueba '.repeat(1000));
const V1 = { version: '9.9', codigo: 99, archivo: 'CascoSOS-debug.apk', tamano: APK.length, sha256: createHash('sha256').update(APK).digest('hex'), fecha: '2026-12-29T10:00:00Z' };

const openssl = (...args) => { const p = spawnSync(OPENSSL, args, { env, encoding: 'utf8' }); assert.equal(p.status, 0, p.stderr || String(p.error)); };
const node = (guion, opciones) => spawnSync(process.execPath, [join(TOOLS, guion), ...Object.entries(opciones).flatMap(([k, v]) => [`--${k}`, String(v)])], { env, encoding: 'utf8' });
const firmar = (cambios = {}) => node('sign-release.mjs', { ficha: r('v1.json'), apk: r('app.apk'), 'clave-privada': r('a.pem'), 'clave-publica': r('a.pub.pem'), salida: r('v2.json'), 'pass-env': 'CLAVE_PRUEBA', ...cambios });
const verificar = (cambios = {}) => node('verify-release.mjs', { ficha: r('v2.json'), apk: r('app.apk'), clave: r('a.pub.pem'), ...cambios });
const guardar = (nombre, contenido) => { writeFileSync(r(nombre), typeof contenido === 'object' && !Buffer.isBuffer(contenido) ? JSON.stringify(contenido) : contenido); return r(nombre); };
const rechazada = (p, motivo) => { assert.equal(p.status, 1, p.stdout + p.stderr); assert.match(p.stderr, motivo); assert.doesNotMatch(p.stdout, /CORRECTA/); };
let v2;

before(() => {
  for (const k of ['a', 'b']) {
    openssl('genpkey', '-algorithm', 'SLH-DSA-SHA2-128s', '-aes-256-cbc', '-pass', 'env:CLAVE_PRUEBA', '-out', r(`${k}.pem`));
    openssl('pkey', '-in', r(`${k}.pem`), '-passin', 'env:CLAVE_PRUEBA', '-pubout', '-out', r(`${k}.pub.pem`));
  }
  guardar('app.apk', APK); guardar('v1.json', V1);
  const p = firmar(); assert.equal(p.status, 0, p.stderr);
  v2 = JSON.parse(readFileSync(r('v2.json'), 'utf8'));
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('mensaje canónico: bytes exactos de la especificación', () => {
  assert.equal(Buffer.from(mensajeCanonico(V1)).toString(), `esquema=2\nversion=9.9\ncodigo=99\narchivo=CascoSOS-debug.apk\ntamano=${APK.length}\nsha256=${V1.sha256}\nfecha=2026-12-29T10:00:00Z\n`);
});

test('acepta una publicación válida, con la clave en PEM o en hexadecimal', () => {
  assert.equal(verificar().status, 0);
  const hex = Buffer.from(readFileSync(r('a.pub.pem'), 'utf8').replace(/-----.*-----|\s/g, ''), 'base64').subarray(-32).toString('hex');
  const p = verificar({ clave: hex }); assert.equal(p.status, 0, p.stderr); assert.match(p.stdout, /CORRECTA: Casco SOS 9\.9/);
});

test('la ficha v2 conserva sin cambios los campos v1 que lee la app', () => {
  const { esquema, [CAMPO_FIRMA]: firma, ...resto } = v2;
  assert.deepEqual(resto, V1); assert.equal(esquema, 2); assert.equal(Buffer.from(firma, 'base64').length, 7856);
});

test('rechaza un APK alterado, del mismo tamaño o de otro', () => {
  const otro = Buffer.from(APK); otro[500] ^= 1;
  rechazada(verificar({ apk: guardar('mal.apk', otro) }), /SHA-256/);
  rechazada(verificar({ apk: guardar('largo.apk', Buffer.concat([APK, Buffer.from('x')])) }), /bytes/);
});

test('rechaza una firma alterada en cualquier zona, truncada o que no es Base64', () => {
  for (const i of [0, 16, 4000, 7855]) {
    const f = Buffer.from(v2[CAMPO_FIRMA], 'base64'); f[i] ^= 1;
    rechazada(verificar({ ficha: guardar('mal.json', { ...v2, [CAMPO_FIRMA]: f.toString('base64') }) }), /no es válida/);
  }
  for (const f of [v2[CAMPO_FIRMA].slice(0, -8), `${v2[CAMPO_FIRMA]}\n`, '', 7]) rechazada(verificar({ ficha: guardar('mal.json', { ...v2, [CAMPO_FIRMA]: f }) }), /formato/);
});

test('rechaza una clave pública errónea', () => rechazada(verificar({ clave: r('b.pub.pem') }), /no es válida/));

test('rechaza cualquier metadato alterado', () => {
  const cambios = { version: '9.8', codigo: 100, tamano: APK.length + 1, sha256: '0'.repeat(64), fecha: '2027-01-01T00:00:00Z' };
  for (const [campo, valor] of Object.entries(cambios)) rechazada(verificar({ ficha: guardar('mal.json', { ...v2, [campo]: valor }) }), /no es válida/);
  rechazada(verificar({ ficha: guardar('mal.json', { ...v2, archivo: '../otro.apk' }) }), /archivo/);
});

test('rechaza una firma hecha con otro contexto o sin contexto', () => {
  guardar('mensaje', Buffer.from(mensajeCanonico(V1)));
  for (const extra of [['-pkeyopt', 'context-string:otro-uso'], []]) {
    openssl('pkeyutl', '-sign', '-rawin', '-inkey', r('a.pem'), '-passin', 'env:CLAVE_PRUEBA', '-in', r('mensaje'), '-out', r('firma'), ...extra);
    rechazada(verificar({ ficha: guardar('mal.json', { ...v2, [CAMPO_FIRMA]: readFileSync(r('firma')).toString('base64') }) }), /no es válida/);
  }
});

test('rechaza una ficha v1, sin esquema o sin firma', () => {
  const { [CAMPO_FIRMA]: _, ...sinFirma } = v2, { esquema: __, ...sinEsquema } = v2;
  for (const f of [V1, sinFirma, sinEsquema]) rechazada(verificar({ ficha: guardar('mal.json', f) }), /no está firmada/);
});

test('rechaza campos repetidos, desconocidos y JSON roto', () => {
  rechazada(verificar({ ficha: guardar('mal.json', JSON.stringify(v2).replace('{', '{"codigo":1,')) }), /repetidos/);
  rechazada(verificar({ ficha: guardar('mal.json', { ...v2, url: 'https://example.com' }) }), /no admitido/);
  rechazada(verificar({ ficha: guardar('mal.json', '{') }), /JSON/);
});

test('rechaza una versión antigua bien firmada si se exige un código mínimo', () => {
  assert.equal(verificar({ 'codigo-minimo': 99 }).status, 0);
  rechazada(verificar({ 'codigo-minimo': 100 }), /menor/);
});

test('no firma si el APK no es el de la ficha o la pareja de claves no coincide', () => {
  rechazada(firmar({ apk: guardar('otro.apk', 'otro'), salida: r('no.json') }), /bytes/);
  rechazada(firmar({ 'clave-publica': r('b.pub.pem'), salida: r('no.json') }), /no es válida/);
  assert.equal(existsSync(r('no.json')), false);
});

test('no firma con una clave privada sin cifrar, dentro del repositorio o con contraseña errónea', () => {
  openssl('pkey', '-in', r('a.pem'), '-passin', 'env:CLAVE_PRUEBA', '-out', r('claro.pem'));
  const claro = firmar({ 'clave-privada': r('claro.pem'), salida: r('no.json') }); assert.equal(claro.status, 2); assert.match(claro.stderr, /no está cifrada/);
  const dentro = firmar({ 'clave-privada': join(TOOLS, 'package.json'), salida: r('no.json') }); assert.equal(dentro.status, 2); assert.match(dentro.stderr, /dentro del repositorio/);
  env.OTRA = 'incorrecta';
  const mala = firmar({ 'pass-env': 'OTRA', salida: r('no.json') }); assert.equal(mala.status, 2); assert.match(mala.stderr, /OpenSSL no pudo firmar/);
  assert.equal(existsSync(r('no.json')), false);
});

test('errores de uso: salida 2, distinta de una publicación rechazada', () => {
  assert.equal(node('verify-release.mjs', {}).status, 2);
  assert.equal(verificar({ clave: 'abc' }).status, 2);
  assert.equal(verificar({ 'codigo-minimo': 'x' }).status, 2);
});
