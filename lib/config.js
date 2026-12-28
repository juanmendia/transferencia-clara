"use strict";

function textoEnv(nombre) {
  return String(process.env[nombre] || "").trim();
}

function esVerdadero(valor) {
  return ["1", "true", "si", "sí", "yes", "on"].includes(String(valor || "").trim().toLowerCase());
}

function esFalso(valor) {
  return ["0", "false", "no", "off"].includes(String(valor || "").trim().toLowerCase());
}

function enVercel() {
  return Boolean(textoEnv("VERCEL") || textoEnv("VERCEL_ENV"));
}

function enProduccion() {
  return enVercel() || textoEnv("NODE_ENV") === "production";
}

function supabaseUrl() {
  return textoEnv("SUPABASE_URL");
}

function supabaseClaveServicio() {
  return textoEnv("SUPABASE_SERVICE_ROLE_KEY");
}

function supabaseClaveAnon() {
  return textoEnv("SUPABASE_ANON_KEY");
}

function supabaseConfigurado() {
  return Boolean(supabaseUrl() && (supabaseClaveServicio() || supabaseClaveAnon()));
}

function modoDemo() {
  const flag = textoEnv("DEMO_MODE");
  if (esVerdadero(flag)) return true;
  if (esFalso(flag)) return false;
  return !supabaseConfigurado() && !enProduccion();
}

function bucketCapturas() {
  return textoEnv("SUPABASE_BUCKET") || "capturas";
}

module.exports = {
  textoEnv,
  enVercel,
  enProduccion,
  supabaseUrl,
  supabaseClaveServicio,
  supabaseClaveAnon,
  supabaseConfigurado,
  modoDemo,
  bucketCapturas,
};
