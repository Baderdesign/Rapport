# Verwendete Software von Dritten

Diese Bibliotheken und Schriften liegen unverändert im Ordner `lib/` und werden mit der App ausgeliefert.
Die vollständigen Lizenztexte stehen jeweils daneben (`LICENSE.txt`, `OFL-*.txt`).

| Name | Version | Lizenz | Ort | Quelle |
|---|---|---|---|---|
| supabase-js | 2.45.4 | MIT | `lib/supabase-js-2.45.4/` | npm `@supabase/supabase-js` |
| jsPDF | 2.5.1 | MIT | `lib/jspdf-2.5.1/` | npm `jspdf` |
| JSZip | 3.10.1 | MIT oder GPL-3.0 (hier: MIT) | `lib/jszip-3.10.1/` | npm `jszip` |
| PDF.js | 3.11.174 | Apache-2.0 | `lib/pdfjs-3.11.174/` | npm `pdfjs-dist` |
| Barlow, Barlow Condensed | Fontsource 5.1.0 | SIL Open Font License 1.1 | `lib/fonts/` | npm `@fontsource/barlow`, `@fontsource/barlow-condensed` |
| IBM Plex Mono | Fontsource 5.1.0 | SIL Open Font License 1.1 | `lib/fonts/` | npm `@fontsource/ibm-plex-mono` |

Nur für Entwickler (nicht in der App): Playwright (Apache-2.0), ESLint (MIT), Prettier (MIT).

## Bekannte Hinweise zu Versionen

- **PDF.js 3.11.174:** CVE-2024-4367 (Code-Ausführung über präparierte PDF). In der App entschärft mit
  `isEvalSupported: false`. Ein Update auf PDF.js 4.x ist empfohlen, braucht aber Tests (andere Schnittstelle).
- **jsPDF 2.5.1:** CVE-2025-29907 und CVE-2025-57810 (Überlastung bei präparierten PNG-Bildern in `addImage`).
  Betrifft nur Bilder, die Nutzer derselben Firma hochladen. Update auf jsPDF 3.x empfohlen, mit Tests.
