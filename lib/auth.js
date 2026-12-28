"use strict";

const crypto = require("crypto");
const datos = require("./datos");
const { PASOS_VACIOS } = require("./constantes");
const { normalizarRespuestas, pasoActualValido } = require("./avance");
const { enProduccion, modoDemo, textoEnv } = require("./config");

const COOKIE = "tc_sesion";
let secretoLocal = "";

function secreto() {
  const desdeEntorno = textoEnv("SESSION_SECRET");
  if (desdeEntorno) return desdeEntorno;
  if (enProduccion()) {
    throw new Error("SESSION_SECRET es obligatorio en producción.");
  }
  if (!secretoLocal) secretoLocal = crypto.randomBytes(32).toString("hex");
  return secretoLocal;
}

function hashClave(clave, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(clave, salt, 64).toString("hex");
  return { salt, hash };
}

function claveValida(clave, salt, hash) {
  const calculado = crypto.scryptSync(clave, salt, 64);
  const esperado = Buffer.from(hash, "hex");
  if (calculado.length !== esperado.length) return false;
  return crypto.timingSafeEqual(calculado, esperado);
}

function firmar(valor) {
  return crypto.createHmac("sha256", secreto()).update(valor).digest("hex");
}

function crearToken(usuarioId) {
  const cuerpo = `${usuarioId}.${Date.now()}`;
  return `${cuerpo}.${firmar(cuerpo)}`;
}

function leerToken(token) {
  if (!token) return null;
  const partes = String(token).split(".");
  if (partes.length !== 3) return null;
  const cuerpo = `${partes[0]}.${partes[1]}`;
  const firma = partes[2];
  const esperada = firmar(cuerpo);
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return partes[0];
}

function leerCookies(req) {
  const salida = {};
  String(req.headers.cookie || "")
    .split(";")
    .map((parte) => parte.trim())
    .filter(Boolean)
    .forEach((parte) => {
      const corte = parte.indexOf("=");
      if (corte === -1) return;
      salida[parte.slice(0, corte)] = decodeURIComponent(parte.slice(corte + 1));
    });
  return salida;
}

function publico(usuario) {
  if (!usuario) return null;
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    correo: usuario.correo,
    rol: usuario.rol,
    vehiculo: usuario.vehiculo,
    ciudad: usuario.ciudad,
    tipo: usuario.tipo,
    pasos: Array.isArray(usuario.pasos) ? usuario.pasos : PASOS_VACIOS.slice(),
    pasoActual: pasoActualValido(usuario.pasoActual),
    respuestas: normalizarRespuestas(usuario.respuestas),
  };
}

async function usuarioDePedido(req) {
  const token = leerCookies(req)[COOKIE];
  const id = leerToken(token);
  return id ? datos.buscarPorId(id) : null;
}

function cookieSesion(valor, extras = "") {
  const seguro = enProduccion() ? "; Secure" : "";
  return `${COOKIE}=${valor}; HttpOnly; Path=/; SameSite=Lax${seguro}${extras}`;
}

function ponerSesion(res, usuarioId) {
  res.setHeader("Set-Cookie", cookieSesion(encodeURIComponent(crearToken(usuarioId))));
}

function cerrarSesion(res) {
  res.setHeader("Set-Cookie", cookieSesion("", "; Max-Age=0"));
}

async function crearUsuario({ nombre, correo, clave, rol, vehiculo, ciudad, tipo = "cliente" }) {
  const credencial = hashClave(clave);
  const usuario = {
    id: crypto.randomUUID(),
    nombre,
    correo: correo.trim().toLowerCase(),
    salt: credencial.salt,
    hash: credencial.hash,
    rol,
    vehiculo,
    ciudad,
    tipo,
    pasos: PASOS_VACIOS.slice(),
    pasoActual: 0,
    respuestas: normalizarRespuestas({}),
    creado: new Date().toISOString(),
  };
  return datos.crearUsuario(usuario);
}

async function asegurarCuentasDemo() {
  if (!modoDemo()) return;
  if (!(await datos.buscarPorCorreo("demo@transferenciaclara.com.ar"))) {
    await crearUsuario({
      nombre: "Cuenta demo",
      correo: "demo@transferenciaclara.com.ar",
      clave: "demo1234",
      rol: "comprador",
      vehiculo: "auto",
      ciudad: "Santa Rosa, La Pampa",
      tipo: "cliente",
    });
  }
  if (!(await datos.buscarPorCorreo("operador@transferenciaclara.com.ar"))) {
    await crearUsuario({
      nombre: "Operador demo",
      correo: "operador@transferenciaclara.com.ar",
      clave: "operador1234",
      rol: "operador",
      vehiculo: "auto",
      ciudad: "Santa Rosa, La Pampa",
      tipo: "operador",
    });
  }
}

async function asegurarOperadorEntorno() {
  const correo = textoEnv("OPERADOR_CORREO").toLowerCase();
  const clave = textoEnv("OPERADOR_CLAVE");
  if (!correo || !clave) return;
  if (clave.length < 8) return;
  if (await datos.buscarPorCorreo(correo)) return;
  await crearUsuario({
    nombre: textoEnv("OPERADOR_NOMBRE") || "Operador",
    correo,
    clave,
    rol: "operador",
    vehiculo: "auto",
    ciudad: "Santa Rosa, La Pampa",
    tipo: "operador",
  });
}

module.exports = {
  PASOS_VACIOS,
  publico,
  usuarioDePedido,
  ponerSesion,
  cerrarSesion,
  crearUsuario,
  claveValida,
  asegurarCuentasDemo,
  asegurarOperadorEntorno,
  buscarPorId: datos.buscarPorId,
  buscarPorCorreo: datos.buscarPorCorreo,
  listarUsuarios: datos.listarUsuarios,
  guardarUsuario: datos.guardarUsuario,
};
