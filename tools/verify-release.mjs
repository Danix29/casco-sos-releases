#!/usr/bin/env node
// Verifica una publicación OTA sin fiarse del servidor que la entrega.
import { readFileSync } from 'node:fs';
import { cargarClavePublica, ejecutar, leerOpciones } from './lib/cli.mjs';
import { ErrorVerificacion, comprobarApk, comprobarFirma, leerFicha, medirArchivo } from './lib/ficha.mjs';

const USO = `Uso: node verify-release.mjs --ficha version.json --apk CascoSOS-debug.apk --clave <PEM o 64 hex>
     [--codigo-minimo N]   rechaza publicaciones con un código menor, aunque estén bien firmadas`;

await ejecutar(USO, async () => {
  const o = leerOpciones(['ficha', 'apk', 'clave'], ['codigo-minimo']);
  const minimo = o['codigo-minimo'] === undefined ? 1 : Number(o['codigo-minimo']);
  if (!Number.isSafeInteger(minimo) || minimo < 1) throw new Error('--codigo-minimo debe ser un entero positivo');
  const clave = cargarClavePublica(o.clave);

  const ficha = leerFicha(readFileSync(o.ficha, 'utf8'));
  comprobarFirma(ficha, clave);                         // primero la firma: hasta aquí nada de la ficha es de fiar
  if (ficha.codigo < minimo) throw new ErrorVerificacion(`el código ${ficha.codigo} es menor que el mínimo exigido (${minimo})`);
  comprobarApk(ficha, await medirArchivo(o.apk));

  console.log(`CORRECTA: Casco SOS ${ficha.version} (código ${ficha.codigo}, ${ficha.fecha})`);
  console.log(`  SHA-256  ${ficha.sha256}`);
  console.log(`  Clave    ${Buffer.from(clave).toString('hex')}`);
});
