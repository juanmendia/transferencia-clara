"use strict";

const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const PROHIBIDOS_NOMBRE = [".env", "secreto.txt"];
const IGNORAR_DIRS = new Set([".git", "node_modules", "uploads", "data"]);

const HALLAZGOS = [];

function relativo(archivo) {
  return path.relative(RAIZ, archivo);
}

function recorrer(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      if (IGNORAR_DIRS.has(entrada.name)) {
        if (entrada.name === "data" || entrada.name === "uploads") {
          for (const interno of fs.readdirSync(completo)) {
            if (interno !== ".gitkeep" && process.env.AUDITAR_DATOS_LOCALES === "1") {
              HALLAZGOS.push(`No debe versionarse ${entrada.name}/${interno}`);
            }
          }
        }
        continue;
      }
      recorrer(completo);
      continue;
    }
    if (entrada.name === ".env" || entrada.name.startsWith(".env.") && entrada.name !== ".env.example") {
      HALLAZGOS.push(`Archivo de entorno presente: ${relativo(completo)}`);
    }
    if (PROHIBIDOS_NOMBRE.includes(entrada.name) && entrada.name !== ".env.example") {
      HALLAZGOS.push(`Archivo prohibido: ${relativo(completo)}`);
    }
    if (/\.(png|jpg|jpeg|webp|woff2|ico)$/i.test(entrada.name)) continue;
    const texto = fs.readFileSync(completo, "utf8");
    const bajo = texto.toLowerCase();
    const esScriptDeControl = relativo(completo).startsWith(`scripts${path.sep}`);
    if (bajo.includes(["flow", "sync"].join(""))) HALLAZGOS.push(`Referencia prohibida en ${relativo(completo)}`);
    if (!esScriptDeControl && bajo.includes(["whats", "app"].join(""))) {
      HALLAZGOS.push(`Mención de un canal no permitido en ${relativo(completo)}`);
    }
    if (!esScriptDeControl && bajo.includes(["video", "llamada"].join(""))) {
      HALLAZGOS.push(`Mención de un canal no permitido en ${relativo(completo)}`);
    }
    if (/BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/.test(texto)) {
      HALLAZGOS.push(`Clave privada en ${relativo(completo)}`);
    }
    if (/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(texto)) {
      HALLAZGOS.push(`Posible token JWT en ${relativo(completo)}`);
    }
    if (/SUPABASE_SERVICE_ROLE_KEY\s*=\s*['\"]?[A-Za-z0-9_\-]{20,}/.test(texto)) {
      HALLAZGOS.push(`Posible service role key en ${relativo(completo)}`);
    }
  }
}

recorrer(RAIZ);

const auth = fs.readFileSync(path.join(RAIZ, "lib/auth.js"), "utf8");
if (!auth.includes("SESSION_SECRET")) HALLAZGOS.push("El secreto de sesión no lee SESSION_SECRET");
if (auth.includes("secreto.txt")) HALLAZGOS.push("Todavía se usa secreto.txt");

if (HALLAZGOS.length) {
  console.error("La auditoría de seguridad encontró problemas:");
  for (const item of HALLAZGOS) console.error(`- ${item}`);
  process.exit(1);
}

console.log("Auditoría de seguridad OK: sin secretos, sin .env, sin referencias prohibidas.");
