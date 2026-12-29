<div align="center">

<img src="docs/hero-banner.png" alt="Casco SOS — Canal OTA de Releases APK" width="100%" />

<br /><br />

[![Última release](https://img.shields.io/github/v/release/Danix29/casco-sos-releases?style=for-the-badge&color=FF2A2A&labelColor=09090C&label=Release)](https://github.com/Danix29/casco-sos-releases/releases/latest)
[![Página de unión](https://img.shields.io/badge/Unirse-casco--sos--releases%2Funirse-34D399?style=for-the-badge&labelColor=09090C)](https://danix29.github.io/casco-sos-releases/unirse/)
[![License: MIT](https://img.shields.io/badge/License-MIT-FF2A2A?style=for-the-badge&labelColor=09090C)](LICENSE)

</div>

---

Canal público de distribución **OTA** del APK Android de **Casco SOS** (proyecto PECL2 · Computación Ubicua · UAH) y su ficha de integridad `version.json`.

## 🔐 Cadena de confianza

```mermaid
flowchart TD
    REL["Release: APK + version.json"]
    REL --> HASH
    REL --> SLH

    subgraph APP["En el móvil (automático)"]
        HASH["1. La app comprueba<br/>tamaño y SHA-256 del APK"] --> AND["2. Android exige la misma<br/>clave de firma que la app instalada"]
        AND --> OK["Actualización instalada"]
    end

    subgraph IND["En un ordenador (manual)"]
        SLH["1. verify-release comprueba la firma<br/>SLH-DSA-SHA2-128s de la ficha"] --> APK["2. Comprueba tamaño<br/>y SHA-256 del APK"]
        APK --> VER["Publicación verificada"]
    end

    PUB["Clave pública de 32 bytes<br/>obtenida por otra vía"] --> SLH
```

| Capa | Qué demuestra | Quién la comprueba |
|---|---|---|
| **SHA-256** | El APK descargado es el que describe `version.json` | La app |
| **Firma Android** | La actualización lleva la misma clave que la app instalada | Android |
| **SLH-DSA-SHA2-128s** ([FIPS 205](https://doi.org/10.6028/NIST.FIPS.205)) | La ficha, y con ella el APK, la firmó quien tiene la clave OTA. Es una firma poscuántica basada en hash | `verify-release` |

> [!IMPORTANT]
> **Estado:** las herramientas están listas, pero todavía no hay clave pública OTA ni releases firmadas con SLH-DSA (la 2.7 y las anteriores no lo están). La app tampoco comprueba esta firma: por ahora es una verificación independiente y manual.

### Verificar una publicación

Requiere Node.js 20.19 o posterior.

```sh
cd tools
npm ci --ignore-scripts
node verify-release.mjs --ficha version.json --apk CascoSOS-debug.apk --clave <clave pública>
```

`--clave` admite un PEM o los 64 dígitos hexadecimales. Compara la clave con una copia publicada **fuera de este repositorio**: quien pudiera cambiar la release también podría cambiar una clave guardada aquí.

<details>
<summary><b>Firmar una publicación (mantenedor)</b></summary>

Requiere [OpenSSL 3.5](https://openssl-library.org/) o posterior. La clave se crea una sola vez, cifrada con contraseña y **fuera del repositorio**:

```sh
openssl genpkey -algorithm SLH-DSA-SHA2-128s -aes-256-cbc -out <ruta privada>/casco-ota.pem
openssl pkey -in <ruta privada>/casco-ota.pem -pubout -out clave-publica-ota.pem
```

En cada publicación, sin conexión:

```sh
node sign-release.mjs --ficha version.json --apk CascoSOS-debug.apk --clave-privada <ruta privada>/casco-ota.pem --clave-publica clave-publica-ota.pem --salida firmada/version.json
```

La ficha resultante sustituye a `version.json` en la release. Si se vuelve a generar la ficha, hay que firmarla otra vez.

Pruebas: `npm test`. Usan claves efímeras e incluyen APK, firma y metadatos alterados, y clave y contexto erróneos.

</details>

El formato exacto está en [`tools/ESPECIFICACION.md`](tools/ESPECIFICACION.md).

## Qué contiene este repositorio

| Ruta | Función |
|---|---|
| `unirse/` | Página web de incorporación ([GitHub Pages](https://danix29.github.io/casco-sos-releases/unirse/)) pensada para abrirse escaneando el **QR de invitación** generado desde la app del ciclista |
| `tools/` | Especificación de `version.json` v2 y herramientas para firmar y verificar publicaciones, con sus pruebas |
| **Releases** | Binarios `APK` firmados + ficha `version.json` con su hash `SHA-256` |

> [!NOTE]
> Este repositorio **no contiene el código fuente de la app ni credenciales**. Si abres `/unirse/` sin un enlace/QR válido, la página te avisará para evitar instalaciones incompletas.

## 📄 Licencia

Distribuido bajo la licencia **[MIT](LICENSE)**.
