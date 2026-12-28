<div align="center">

# Casco SOS · Publicaciones de la app

Canal público de distribución OTA del APK Android de **Casco SOS** (proyecto PECL2 · Computación Ubicua · UAH) y su ficha `version.json`.

[![Última release](https://img.shields.io/github/v/release/Danix29/casco-sos-releases?style=for-the-badge&color=FF2A2A&labelColor=161616&label=Release)](https://github.com/Danix29/casco-sos-releases/releases/latest)
[![Página de unión](https://img.shields.io/badge/Unirse-casco--sos--releases%2Funirse-085041?style=for-the-badge)](https://danix29.github.io/casco-sos-releases/unirse/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

</div>

---

## Qué contiene este repositorio

- **`unirse/`** — Página web publicada en [GitHub Pages](https://danix29.github.io/casco-sos-releases/unirse/) para facilitar la descarga e instalación inicial de la app.
- **Releases (`APK` + `version.json`)** — Canal de respaldo usado por la app Android para actualizarse cuando el servidor principal del proyecto no está accesible.

## Seguridad de las actualizaciones

No hay código fuente ni credenciales en este repositorio. Cada actualización se instala únicamente si:

1. El APK está firmado con la **misma clave de firma** que la app ya instalada en el dispositivo.
2. Su hash **SHA-256** coincide exactamente con el declarado en `version.json`.

## Licencia

Distribuido bajo la licencia [MIT](LICENSE).
