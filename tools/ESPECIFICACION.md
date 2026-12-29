# `version.json` v2: ficha OTA firmada

Formato de la ficha que acompaña a cada APK de Casco SOS y de su firma **SLH-DSA-SHA2-128s** ([FIPS 205](https://doi.org/10.6028/NIST.FIPS.205)).

## Campos

| Campo | Tipo | Regla |
|---|---|---|
| `version` | texto | `[0-9A-Za-z.+-]`, de 1 a 20 caracteres |
| `codigo` | entero | `versionCode` de Android, de 1 a 2 100 000 000 |
| `archivo` | texto | siempre `CascoSOS-debug.apk` |
| `tamano` | entero | bytes del APK, de 1 a 209 715 200 |
| `sha256` | texto | 64 dígitos hexadecimales en minúscula |
| `fecha` | texto | UTC, `AAAA-MM-DDThh:mm:ssZ` |
| `esquema` | entero | `2` |
| `slh_dsa_sha2_128s_sig` | texto | firma de 7 856 bytes en Base64 estándar, con relleno y sin saltos (10 476 caracteres) |

Los seis primeros son los de la v1, con el mismo nombre y significado. El actualizador actual de la app solo lee esos seis, así que admite una ficha v2 sin cambios.

Un verificador de v2 debe rechazar los campos ausentes, repetidos o desconocidos. Añadir un campo exige un `esquema` nuevo.

## Mensaje canónico

No se firma el JSON, cuyo formato puede variar, sino estos bytes en UTF-8: una línea `campo=valor` por campo, en este orden, sin espacios y todas acabadas en LF (`0x0A`), también la última. Los enteros van en decimal, sin ceros a la izquierda.

```text
esquema=2
version=<version>
codigo=<codigo>
archivo=<archivo>
tamano=<tamano>
sha256=<sha256>
fecha=<fecha>
```

Las reglas de la tabla impiden que un valor contenga un salto de línea, por lo que dos fichas distintas no producen el mismo mensaje. El APK queda cubierto a través de `sha256` y `tamano`.

## Firma

- Algoritmo: SLH-DSA-SHA2-128s en su variante **pura** (`slh_sign`, sin prehash).
- Separación de dominio: la cadena `casco-sos-ota-v1` (16 bytes ASCII) es el **contexto** (`ctx`) de FIPS 205. No se antepone al mensaje.
- Clave pública: 32 bytes. Se distribuye como PEM (OID `2.16.840.1.101.3.4.3.20`) o como 64 dígitos hexadecimales.

`sign-release` firma con OpenSSL y comprueba el resultado con `@noble/post-quantum`, una implementación distinta.

## Verificación

1. Validar los campos.
2. Comprobar `esquema` y la firma con una clave pública obtenida **por otra vía**.
3. Si se conoce la versión instalada, exigir un `codigo` mínimo.
4. Comprobar el tamaño y el SHA-256 del APK.

Si falla un paso, se rechaza la publicación. `verify-release` termina con `0` si es correcta, `1` si la rechaza y `2` si hay un error de uso o del entorno.

## Por qué SLH-DSA-SHA2-128s

- Su seguridad se apoya en propiedades de la función hash (aquí, SHA-256), sin supuestos sobre retículos ni otros problemas algebraicos. Es de categoría 1 del NIST.
- La clave pública es pequeña y se puede fijar en una app o en un dispositivo.
- A cambio, la firma es grande y firmar es más lento que con otros esquemas. Aquí importa poco: hay pocas publicaciones y 7,9 kB no son nada junto a un APK de 25 MB.

## Qué no cubre

- **La app todavía no comprueba esta firma.** Hoy solo protege a quien ejecuta `verify-release`.
- **Clave privada robada:** quien la tenga puede firmar. No hay mecanismo de revocación.
- **Versiones antiguas:** siguen teniendo una firma válida; para rechazarlas hace falta `--codigo-minimo`.
- **Contenido del APK:** la firma acredita su origen, no que esté libre de fallos.
- **Implementación:** según sus autores, `@noble/post-quantum` no ha tenido una auditoría independiente.
