"use strict";
/* Wochenrapport / Bader Design: Teil 23_pdfjs (Ladereihenfolge siehe index.html) */

/* PDF-Dateien lesen mit pdf.js 6.5.438, Ausgabe «legacy» (läuft auch in älteren Browsern).
 * Gebraucht beim Einfügen eines PDFs in eine Offerte (Seiten als Bild) und beim Lesen eines Merkblatts
 * (Farbprodukte). Ab Version 4 ist pdf.js ein Modul: Es wird mit import() geladen und meldet sich danach
 * als window.pdfjsLib. Die Dateien heissen .js statt .mjs, damit jeder Server sie als JavaScript ausliefert.
 * Der Ordner wasm/ enthält die Bild-Decoder für JPEG 2000 und JBIG2 (häufig in eingescannten PDFs) und die
 * Farbumrechnung; pdf.js 3 hatte diese im Programm selbst.
 * Die Lücke CVE-2024-4367 (pdf.js 3.x) ist seit 4.2.67 behoben; die frühere Abschaltung isEvalSupported
 * gibt es in Version 6 nicht mehr.
 * Anschluss: offEditAddFiles (06), fpPdfText (17). */

var PDFJS_ORDNER = "lib/pdfjs-6.5.438/";

function pdfjsPfad(datei) {
  return new URL(PDFJS_ORDNER + datei, document.baseURI).href;
}
/* pdf.js einmal laden; Fehler gehen mit verständlichem Text an den Aufrufer */
async function pdfjsLaden() {
  if (!window.pdfjsLib) {
    try {
      await import(pdfjsPfad("pdf.min.js"));
    } catch (e) {
      logFehler("23_pdfjs pdfjsLaden", e);
      throw new Error("Das PDF-Programm konnte nicht geladen werden. Bitte Internet prüfen.");
    }
  }
  if (!window.pdfjsLib) throw new Error("Das PDF-Programm ist nicht verfügbar.");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsPfad("pdf.worker.min.js");
  return window.pdfjsLib;
}
/* PDF öffnen (Datei oder Blob); Ergebnis wie pdfjsLib.getDocument(...).promise */
async function pdfOeffnen(file) {
  const lib = await pdfjsLaden();
  return lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: pdfjsPfad("wasm/"),
    isImageDecoderSupported: false /* JPEG selbst dekodieren: mit dem Browser-Decoder blieben Fotos in Safari weiss */
  }).promise;
}
