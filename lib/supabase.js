"use strict";

const { createClient } = require("@supabase/supabase-js");
const {
  supabaseUrl,
  supabaseClaveServicio,
  supabaseClaveAnon,
  supabaseConfigurado,
} = require("./config");

let cliente = null;

function claveSupabase() {
  return supabaseClaveServicio() || supabaseClaveAnon();
}

function obtenerCliente() {
  if (!supabaseConfigurado()) return null;
  if (cliente) return cliente;
  cliente = createClient(supabaseUrl(), claveSupabase(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}

function usaSupabase() {
  return Boolean(obtenerCliente());
}

module.exports = {
  obtenerCliente,
  usaSupabase,
};
