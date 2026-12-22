/* ESLint-Regeln für den Wochenrapport.
 * Die Teile 01–21 sind klassische Skripte mit gemeinsamem globalem Bereich. Damit ESLint Namen aus
 * anderen Dateien kennt, werden alle obersten Deklarationen der Teile hier automatisch gesammelt.
 * Start im Projektordner:  npm install  und dann  npm run lint */
"use strict";
const fs = require("fs");
const path = require("path");
const js = require("@eslint/js");
const globals = require("globals");
const espree = require("espree");

const TEILE = fs.readdirSync(__dirname).filter((f) => /^\d\d_.*\.js$/.test(f) || f === "qr.js");

function obersteNamen() {
  const namen = {};
  for (const f of TEILE) {
    const ast = espree.parse(fs.readFileSync(path.join(__dirname, f), "utf8"), {
      ecmaVersion: 2022,
      sourceType: "script"
    });
    for (const n of ast.body) {
      if (n.type === "FunctionDeclaration" && n.id) namen[n.id.name] = "writable";
      if (n.type === "VariableDeclaration")
        n.declarations.forEach((d) => {
          if (d.id.type === "Identifier") namen[d.id.name] = "writable";
        });
    }
  }
  return namen;
}

module.exports = [
  { ignores: ["node_modules/**", "tests/node_modules/**", "lib/**"] /* lib: fremde Bibliotheken, unverändert */ },
  js.configs.recommended,
  {
    files: ["[0-9][0-9]_*.js", "qr.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        ...globals.browser,
        ...obersteNamen(),
        SUPABASE_URL: "readonly",
        SUPABASE_ANON_KEY: "readonly" /* in index.html */,
        supabase: "readonly",
        jspdf: "readonly",
        JSZip: "readonly",
        pdfjsLib: "readonly"
      }
    },
    rules: {
      "no-redeclare": "off" /* gleiche oberste Namen in mehreren Teilen sind gewollt (gemeinsamer Bereich) */,
      "no-unused-vars": ["warn", { vars: "local", args: "none", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-var": "off",
      "prefer-const": "off"
    }
  },
  {
    files: ["sw.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.serviceworker } },
    rules: { "no-unused-vars": ["warn", { caughtErrors: "none" }] }
  },
  {
    files: ["kalk_farbe.js"] /* gemeinsames Programm der Rechner Novacolor und Naturofloor; KF steht in der Seite */,
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.browser, KF: "readonly" } },
    rules: { "no-unused-vars": ["warn", { vars: "local", args: "none", caughtErrors: "none" }] }
  },
  {
    files: ["tests/*.js", "eslint.config.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: { ...globals.node, ...globals.browser } },
    rules: { "no-unused-vars": ["warn", { caughtErrors: "none" }] }
  }
];
