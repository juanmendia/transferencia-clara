"use strict";

const crypto = require("crypto");
const { leerJson, escribirJson, guardarCapturaLocal, leerCapturaLocal, asegurarUploads } = require("./almacen");
const { obtenerCliente, usaSupabase } = require("./supabase");
const { bucketCapturas } = require("./config");
const { PASOS_VACIOS } = require("./constantes");
const { normalizarRespuestas, pasoActualValido } = require("./avance");

function usuarioDesdeFila(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    nombre: fila.nombre,
    correo: fila.correo,
    salt: fila.salt,
    hash: fila.hash,
    rol: fila.rol,
    vehiculo: fila.vehiculo,
    ciudad: fila.ciudad,
    tipo: fila.tipo,
    pasos: Array.isArray(fila.pasos) ? fila.pasos : PASOS_VACIOS.slice(),
    pasoActual: pasoActualValido(fila.paso_actual ?? fila.pasoActual),
    respuestas: normalizarRespuestas(fila.respuestas),
    creado: fila.creado,
  };
}

function filaDesdeUsuario(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    correo: usuario.correo,
    salt: usuario.salt,
    hash: usuario.hash,
    rol: usuario.rol,
    vehiculo: usuario.vehiculo,
    ciudad: usuario.ciudad,
    tipo: usuario.tipo,
    pasos: Array.isArray(usuario.pasos) ? usuario.pasos : PASOS_VACIOS.slice(),
    paso_actual: pasoActualValido(usuario.pasoActual),
    respuestas: normalizarRespuestas(usuario.respuestas),
    creado: usuario.creado || new Date().toISOString(),
  };
}

function mensajeDesdeFila(fila) {
  return {
    id: fila.id,
    autor: fila.autor,
    texto: fila.texto,
    adjunto: fila.adjunto,
    fecha: fila.fecha,
  };
}

function usuariosLocales() {
  const lista = leerJson("usuarios.json", []);
  return Array.isArray(lista) ? lista : [];
}

function conversacionesLocales() {
  const datos = leerJson("conversaciones.json", {});
  return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
}

function solicitudesLocales() {
  const lista = leerJson("solicitudes.json", []);
  return Array.isArray(lista) ? lista : [];
}

async function listarUsuarios() {
  if (!usaSupabase()) return usuariosLocales();
  const { data, error } = await obtenerCliente().from("usuarios").select("*").order("creado", { ascending: true });
  if (error) throw error;
  return (data || []).map(usuarioDesdeFila);
}

async function buscarPorId(id) {
  if (!id) return null;
  if (!usaSupabase()) return usuariosLocales().find((item) => item.id === id) || null;
  const { data, error } = await obtenerCliente().from("usuarios").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return usuarioDesdeFila(data);
}

async function buscarPorCorreo(correo) {
  const normalizado = String(correo || "").trim().toLowerCase();
  if (!normalizado) return null;
  if (!usaSupabase()) return usuariosLocales().find((item) => item.correo === normalizado) || null;
  const { data, error } = await obtenerCliente().from("usuarios").select("*").eq("correo", normalizado).maybeSingle();
  if (error) throw error;
  return usuarioDesdeFila(data);
}

async function guardarUsuario(usuario) {
  if (!usaSupabase()) {
    const lista = usuariosLocales();
    const indice = lista.findIndex((item) => item.id === usuario.id);
    if (indice === -1) lista.push(usuario);
    else lista[indice] = usuario;
    escribirJson("usuarios.json", lista);
    return usuario;
  }
  const { error } = await obtenerCliente().from("usuarios").upsert(filaDesdeUsuario(usuario), { onConflict: "id" });
  if (error) throw error;
  await obtenerCliente().from("avance_wizard").upsert(
    {
      usuario_id: usuario.id,
      pasos: Array.isArray(usuario.pasos) ? usuario.pasos : PASOS_VACIOS.slice(),
      paso_actual: pasoActualValido(usuario.pasoActual),
      respuestas: normalizarRespuestas(usuario.respuestas),
      actualizado: new Date().toISOString(),
    },
    { onConflict: "usuario_id" }
  );
  return usuario;
}

async function crearUsuario(usuario) {
  await guardarUsuario(usuario);
  if (!usaSupabase()) {
    const chats = conversacionesLocales();
    if (!chats[usuario.id]) chats[usuario.id] = [];
    escribirJson("conversaciones.json", chats);
  }
  if (usuario.tipo !== "operador") {
    await crearSolicitud({
      usuarioId: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol,
      vehiculo: usuario.vehiculo,
      ciudad: usuario.ciudad,
    });
  }
  return usuario;
}

async function listarMensajes(usuarioId) {
  if (!usaSupabase()) {
    const chats = conversacionesLocales();
    return Array.isArray(chats[usuarioId]) ? chats[usuarioId] : [];
  }
  const { data, error } = await obtenerCliente()
    .from("mensajes")
    .select("*")
    .eq("usuario_id", usuarioId)
    .order("fecha", { ascending: true });
  if (error) throw error;
  return (data || []).map(mensajeDesdeFila);
}

async function agregarMensaje(usuarioId, mensaje) {
  if (!usaSupabase()) {
    const chats = conversacionesLocales();
    if (!Array.isArray(chats[usuarioId])) chats[usuarioId] = [];
    chats[usuarioId].push(mensaje);
    escribirJson("conversaciones.json", chats);
    return chats[usuarioId];
  }
  const cliente = obtenerCliente();
  const { error: errorConversacion } = await cliente.from("conversaciones").upsert(
    { usuario_id: usuarioId, actualizado: new Date().toISOString() },
    { onConflict: "usuario_id" }
  );
  if (errorConversacion) throw errorConversacion;
  const { error } = await cliente.from("mensajes").insert({
    id: mensaje.id,
    usuario_id: usuarioId,
    autor: mensaje.autor,
    texto: mensaje.texto,
    adjunto: mensaje.adjunto,
    fecha: mensaje.fecha,
  });
  if (error) throw error;
  return listarMensajes(usuarioId);
}

async function buscarAdjunto(nombre) {
  if (!usaSupabase()) {
    const chats = conversacionesLocales();
    for (const [usuarioId, mensajes] of Object.entries(chats)) {
      if ((mensajes || []).some((item) => item.adjunto === `/uploads/${nombre}`)) {
        return { usuarioId, nombre };
      }
    }
    return null;
  }
  const { data, error } = await obtenerCliente()
    .from("mensajes")
    .select("usuario_id, adjunto")
    .eq("adjunto", `/uploads/${nombre}`)
    .maybeSingle();
  if (error) throw error;
  return data ? { usuarioId: data.usuario_id, nombre } : null;
}

async function guardarCaptura({ nombre, buffer, mime }) {
  if (!usaSupabase()) {
    asegurarUploads();
    guardarCapturaLocal(nombre, buffer);
    return `/uploads/${nombre}`;
  }
  const { error } = await obtenerCliente()
    .storage.from(bucketCapturas())
    .upload(nombre, buffer, { contentType: mime, upsert: false });
  if (error) throw error;
  return `/uploads/${nombre}`;
}

async function leerCaptura(nombre) {
  if (!usaSupabase()) return leerCapturaLocal(nombre);
  const { data, error } = await obtenerCliente().storage.from(bucketCapturas()).download(nombre);
  if (error || !data) return leerCapturaLocal(nombre);
  const bytes = Buffer.from(await data.arrayBuffer());
  return bytes;
}

async function crearSolicitud({ usuarioId, nombre, correo, rol, vehiculo, ciudad }) {
  const solicitud = {
    id: crypto.randomUUID(),
    usuarioId,
    nombre,
    correo,
    rol,
    vehiculo,
    ciudad,
    estado: "nueva",
    creado: new Date().toISOString(),
  };
  if (!usaSupabase()) {
    const lista = solicitudesLocales();
    lista.push(solicitud);
    escribirJson("solicitudes.json", lista);
    return solicitud;
  }
  const { error } = await obtenerCliente().from("solicitudes").insert({
    id: solicitud.id,
    usuario_id: usuarioId,
    nombre,
    correo,
    rol,
    vehiculo,
    ciudad,
    estado: solicitud.estado,
    creado: solicitud.creado,
  });
  if (error) throw error;
  return solicitud;
}

async function listarSolicitudes() {
  if (!usaSupabase()) return solicitudesLocales();
  const { data, error } = await obtenerCliente().from("solicitudes").select("*").order("creado", { ascending: false });
  if (error) throw error;
  return data || [];
}

module.exports = {
  listarUsuarios,
  buscarPorId,
  buscarPorCorreo,
  guardarUsuario,
  crearUsuario,
  listarMensajes,
  agregarMensaje,
  buscarAdjunto,
  guardarCaptura,
  leerCaptura,
  crearSolicitud,
  listarSolicitudes,
};
