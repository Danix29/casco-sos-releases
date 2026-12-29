<div align="center">

<img src="docs/hero-banner.png" alt="Casco SOS — Canal OTA de Releases APK" width="100%" />

<br /><br />

[![Última release](https://img.shields.io/github/v/release/Danix29/casco-sos-releases?style=for-the-badge&color=FF2A2A&labelColor=09090C&label=Release)](https://github.com/Danix29/casco-sos-releases/releases/latest)
[![Página de unión](https://img.shields.io/badge/Unirse-casco--sos--releases%2Funirse-34D399?style=for-the-badge&labelColor=09090C)](https://danix29.github.io/casco-sos-releases/unirse/)
[![License: MIT](https://img.shields.io/badge/License-MIT-FF2A2A?style=for-the-badge&labelColor=09090C)](LICENSE)

</div>

---

Canal público de distribución **OTA** del APK Android de **Casco SOS** (proyecto PECL2 · Computación Ubicua · UAH) y su ficha de integridad `version.json`.

## 🔐 Verificación de actualizaciones OTA

```mermaid
flowchart LR
    APP["App Android Casco SOS"] --> CHK["Consulta version.json<br/>(respaldo en GitHub)"]
    CHK --> SIG["1. Comprueba misma clave de firma"]
    SIG --> HASH["2. Verifica hash SHA-256 del APK"]
    HASH --> OK["Instalación autorizada"]
```

## Qué contiene este repositorio

| Ruta | Función |
|---|---|
| `unirse/` | Página web de incorporación ([GitHub Pages](https://danix29.github.io/casco-sos-releases/unirse/)) pensada para abrirse escaneando el **QR de invitación** generado desde la app del ciclista |
| **Releases** | Binarios `APK` firmados + ficha `version.json` con su hash `SHA-256` |

> [!NOTE]
> Este repositorio **no contiene código fuente ni credenciales**. Si abres `/unirse/` sin un enlace/QR válido, la página te avisará para evitar instalaciones incompletas.

## 📄 Licencia

Distribuido bajo la licencia **[MIT](LICENSE)**.
