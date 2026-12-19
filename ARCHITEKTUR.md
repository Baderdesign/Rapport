# Architektur und nächste Schritte

## Heutiger Stand

- 16 klassische Skripte (`01_…` bis `16_…`), von `index.html` in fester Reihenfolge geladen
  (`15_…` und `16_…` vor `14_start.js`).
  Sie teilen sich einen globalen Bereich: Funktionen und oberste Variablen einer Datei sind in allen
  anderen sichtbar. 474 Funktionen liegen so auf oberster Ebene (insgesamt rund 2260 Funktionen).
- Zustand der App liegt in globalen Variablen (z. B. `state`, `user`, `sb`).
- Seiten mit eigenem Skript: `station.html`, `stempel.html`, `kalk_*.html` (iframe, `postMessage`).
- Rechte werden ausschliesslich in der Datenbank geprüft (RLS, `SECURITY DEFINER`-Funktionen, `my_member()`).
  Die App blendet nur Menüs ein oder aus.

## Bekannte Schwächen

1. **Globaler Bereich:** Abhängigkeiten zwischen den Dateien sind nicht sichtbar; Namenskollisionen möglich.
2. **Grosse Dateien:** `08`, `10`, `11` haben je über 3000 Zeilen und mehrere Themen.
3. **Testabdeckung:** 18 Browser-Tests decken die wichtigsten Abläufe ab, nicht alle (z. B. Regie, Abnahme,
   Offerten, Station nur Laden).
4. **Seiten-Skripte** (`station.html`, `stempel.html`, `kalk_*.html`): noch `var`, nicht in ESLint.

## Empfohlener Weg zu Modulen (schrittweise, nicht in einem Zug)

Ein Umbau aller Dateien auf einmal ist bei dieser Testabdeckung nicht verantwortbar. Vorgehen:

1. **Tests zuerst ausbauen:** pro Bereich mindestens ein Ablauf-Test (Regie, Abnahme, Offerte, Export, Station).
2. **Abhängigkeiten sichtbar machen:** pro Datei aufschreiben, welche globalen Namen sie bereitstellt und nutzt
   (die ESLint-Konfiguration sammelt die bereitgestellten bereits automatisch).
3. **Ein Bereich nach dem anderen** in ein ES-Modul überführen (`<script type="module">`), beginnend mit
   Teilen ohne Abhängigkeiten (z. B. `qr.js`, Rechner, Feiertage). Was andere Teile noch brauchen,
   vorerst über `window.…` bereitstellen und später ersetzen.
4. **Grosse Dateien nach Thema trennen** (z. B. `11_dateien_speicher.js` in Dateien, Fotos, Warteschlange,
   Spesen, Rechner), jeweils mit Test vorher und nachher.
5. Erst am Schluss einen Build-Schritt (z. B. esbuild) einführen, falls nötig. Heute ist keiner nötig.

Jeder Schritt einzeln ausliefern und mit `npm run check` prüfen.
