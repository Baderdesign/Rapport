# Verwendete Software von Dritten

Diese Bibliotheken und Schriften liegen unverändert im Ordner `lib/` und werden mit der App ausgeliefert.
Die vollständigen Lizenztexte stehen jeweils daneben (`LICENSE.txt`, `OFL-*.txt`).

| Name | Version | Lizenz | Ort | Quelle |
|---|---|---|---|---|
| supabase-js | 2.45.4 | MIT | `lib/supabase-js-2.45.4/` | npm `@supabase/supabase-js` |
| jsPDF | 4.2.1 | MIT | `lib/jspdf-4.2.1/` | npm `jspdf` |
| JSZip | 3.10.2 | MIT oder GPL-3.0 (hier: MIT) | `lib/jszip-3.10.2/` | npm `jszip` |
| PDF.js | 6.5.438 (legacy) | Apache-2.0; Bild-Decoder in `wasm/`: JBIG2 (BSD-3, PDFium), OpenJPEG (BSD-2), qcms (MIT), Lizenztexte im Ordner | `lib/pdfjs-6.5.438/` | npm `pdfjs-dist` |
| Barlow, Barlow Condensed | Fontsource 5.1.0 | SIL Open Font License 1.1 | `lib/fonts/` | npm `@fontsource/barlow`, `@fontsource/barlow-condensed` |
| IBM Plex Mono | Fontsource 5.1.0 | SIL Open Font License 1.1 | `lib/fonts/` | npm `@fontsource/ibm-plex-mono` |

Nur für Entwickler (nicht in der App): Playwright (Apache-2.0), ESLint (MIT), Prettier (MIT).

## Bekannte Hinweise zu Versionen

- **PDF.js 3.11.174:** CVE-2024-4367 (Code-Ausführung über präparierte PDF). In der App entschärft mit
  `isEvalSupported: false`. Ein Update auf PDF.js 4.x ist empfohlen, braucht aber Tests (andere Schnittstelle).
- **jsPDF 4.2.1** (seit v370): keine bekannten Lücken (Stand 19.12.2026). Die App nutzt keine Formularfelder,
  kein `addJS`, keine Metadaten und keine Ausgabe in ein neues Fenster.
