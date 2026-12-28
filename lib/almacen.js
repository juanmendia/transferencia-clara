"use strict";

const fs = require("fs");
const path = require("path");
const { enVercel } = require("./config");

const RAIZ = path.join(__dirname, "..");
const DATA_DIR = enVercel() ? path.join("/tmp", "transferencia-clara-data") : path.join(RAIZ, "data");
const UPLOADS_DIR = enVercel() ? path.join("/tmp", "transferencia-clara-uploads") : path.join(RAIZ, "uploads");

const memoria = {
  json: new Map(),
  capturas: new Map(),
};

function asegurarDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function rutaDato(nombre) {
  return path.join(DATA_DIR, nombre);
}

function discoDisponible() {
  try {
    asegurarDir(DATA_DIR);
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
    return true;
  } catch (error) {
    return false;
  }
}

function leerJson(nombre, valorPorDefecto) {
  if (memoria.json.has(nombre)) {
    return structuredClone(memoria.json.get(nombre));
  }
  if (!discoDisponible()) {
    const inicial = structuredClone(valorPorDefecto);
    memoria.json.set(nombre, inicial);
    return structuredClone(inicial);
  }
  const archivo = rutaDato(nombre);
  if (!fs.existsSync(archivo)) {
    escribirJson(nombre, valorPorDefecto);
    return structuredClone(valorPorDefecto);
  }
  try {
    const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
    memoria.json.set(nombre, datos);
    return structuredClone(datos);
  } catch (error) {
    return structuredClone(valorPorDefecto);
  }
}

function escribirJson(nombre, valor) {
  const copia = structuredClone(valor);
  memoria.json.set(nombre, copia);
  if (!discoDisponible()) return;
  const archivo = rutaDato(nombre);
  const temporal = archivo + ".tmp";
  fs.writeFileSync(temporal, JSON.stringify(copia, null, 2) + "\n", "utf8");
  fs.renameSync(temporal, archivo);
}

function asegurarUploads() {
  try {
    asegurarDir(UPLOADS_DIR);
  } catch (error) {
    // En entornos de solo lectura se usa memoria.
  }
}

function guardarCapturaLocal(nombre, buffer) {
  memoria.capturas.set(nombre, Buffer.from(buffer));
  try {
    asegurarUploads();
    fs.writeFileSync(path.join(UPLOADS_DIR, nombre), buffer);
  } catch (error) {
    // Si el disco no admite escritura, queda en memoria.
  }
}

function leerCapturaLocal(nombre) {
  if (memoria.capturas.has(nombre)) return Buffer.from(memoria.capturas.get(nombre));
  const archivo = path.join(UPLOADS_DIR, nombre);
  if (!fs.existsSync(archivo)) return null;
  return fs.readFileSync(archivo);
}

module.exports = {
  DATA_DIR,
  UPLOADS_DIR,
  leerJson,
  escribirJson,
  asegurarUploads,
  guardarCapturaLocal,
  leerCapturaLocal,
};
