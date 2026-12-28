"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RAIZ = path.join(__dirname, "..");

const OBLIGATORIOS = [
  "server.js",
  "api/index.js",
  "vercel.json",
  "package.json",
  ".env.example",
  ".gitignore",
  "README.md",
  "supabase/schema.sql",
  "lib/auth.js",
  "lib/datos.js",
  "lib/almacen.js",
  "lib/supabase.js",
  "lib/config.js",
  "public/css/styles.css",
  "public/css/fonts.css",
  "public/js/portal.js",
  "public/js/panel.js",
  "public/js/main.js",
  "public/img/marca.svg",
  "public/img/simbolo-claro.svg",
  "public/img/simbolo-oscuro.svg",
  "public/img/favicon.svg",
  "public/fonts/source-sans-3-latin.woff2",
  "public/fonts/source-serif-4-latin.woff2",
];

function fallar(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

for (const relativo of OBLIGATORIOS) {
  if (!fs.existsSync(path.join(RAIZ, relativo))) fallar(`Falta el archivo ${relativo}`);
}

const js = [];
function recorrer(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.name === "node_modules" || entrada.name === ".git") continue;
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) recorrer(completo);
    else if (entrada.name.endsWith(".js")) js.push(completo);
  }
}
recorrer(RAIZ);

for (const archivo of js) {
  const resultado = spawnSync(process.execPath, ["--check", archivo], { encoding: "utf8" });
  if (resultado.status !== 0) {
    fallar(`Error de sintaxis en ${path.relative(RAIZ, archivo)}\n${resultado.stderr}`);
  }
}

const gitignore = fs.readFileSync(path.join(RAIZ, ".gitignore"), "utf8");
for (const regla of [".env", "node_modules/", "data/*.json", "data/secreto.txt", "uploads/*"]) {
  if (!gitignore.includes(regla)) fallar(`.gitignore no bloquea ${regla}`);
}

console.log(`Verificación de sintaxis y archivos OK (${js.length} archivos JS).`);
