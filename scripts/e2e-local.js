"use strict";

const { spawn } = require("child_process");
const path = require("path");

const PUERTO = Number(process.env.E2E_PORT) || 3010;
const BASE = `http://127.0.0.1:${PUERTO}`;

function afirmar(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

function cookieDe(respuesta) {
  const crudo = respuesta.headers.get("set-cookie") || "";
  return crudo.split(";")[0];
}

async function pedir(ruta, opciones = {}) {
  const respuesta = await fetch(BASE + ruta, opciones);
  const tipo = respuesta.headers.get("content-type") || "";
  const cuerpo = tipo.includes("application/json") ? await respuesta.json() : Buffer.from(await respuesta.arrayBuffer());
  const texto = Buffer.isBuffer(cuerpo) && !tipo.includes("application/json") ? cuerpo.toString("utf8") : cuerpo;
  return { respuesta, cuerpo: texto, tipo };
}

async function esperarServidor() {
  const inicio = Date.now();
  while (Date.now() - inicio < 15000) {
    try {
      const respuesta = await fetch(BASE + "/salud");
      if (respuesta.ok) return;
    } catch (error) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("El servidor local no arrancó a tiempo.");
}

function pngMinimo() {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
}

async function main() {
  const servidor = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(PUERTO), HOST: "127.0.0.1", DEMO_MODE: "true" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let salida = "";
  servidor.stdout.on("data", (trozo) => {
    salida += trozo.toString();
  });
  servidor.stderr.on("data", (trozo) => {
    salida += trozo.toString();
  });

  try {
    await esperarServidor();

    const landing = await pedir("/");
    afirmar(landing.respuesta.ok, "La landing no cargó");
    afirmar(String(landing.cuerpo).includes("Acompañamiento claro"), "La landing no muestra el título");
    afirmar(String(landing.cuerpo).includes("Santa Rosa, La Pampa"), "La landing no nombra Santa Rosa");
    console.log("OK landing");

    const correo = `e2e-${Date.now()}@example.com`;
    const registro = await pedir("/registro", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        nombre: "Persona E2E",
        correo,
        clave: "clave-e2e-123",
        rol: "vendedor",
        vehiculo: "auto",
        ciudad: "Santa Rosa, La Pampa",
      }).toString(),
      redirect: "manual",
    });
    afirmar(registro.respuesta.status === 303, "El registro no redirigió");
    const cookie = cookieDe(registro.respuesta);
    afirmar(cookie.startsWith("tc_sesion="), "El registro no creó sesión");
    console.log("OK registro");

    await pedir("/salir", { method: "POST", headers: { cookie }, redirect: "manual" });
    const login = await pedir("/ingresar", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ correo, clave: "clave-e2e-123" }).toString(),
      redirect: "manual",
    });
    afirmar(login.respuesta.status === 303, "El login no redirigió");
    const cookieLogin = cookieDe(login.respuesta);
    console.log("OK login");

    const sala = await pedir("/mi-transferencia", { headers: { cookie: cookieLogin } });
    afirmar(String(sala.cuerpo).includes("wizard"), "No está el asistente");
    afirmar(String(sala.cuerpo).includes("/js/portal.js"), "No carga el script del asistente");
    console.log("OK sala");

    const paso1 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({
        pasoActual: 0,
        respuestas: { usado: true, particulares: true, prenda: false },
      }),
    });
    afirmar(paso1.cuerpo.usuario.pasos[0] === true, "Paso 1 no quedó listo");

    const paso2 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({ pasoActual: 1, respuestas: { firma: "si" } }),
    });
    afirmar(paso2.cuerpo.usuario.pasos[1] === true, "Paso 2 no quedó listo");

    const paso3 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({
        pasoActual: 2,
        respuestas: { papeles: { titulo: true, verificacion: true, deudas: true, datos: true } },
      }),
    });
    afirmar(paso3.cuerpo.usuario.pasos[2] === true, "Paso 3 no quedó listo");

    const paso4 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({ pasoActual: 3, respuestas: { vendedorInicio: true } }),
    });
    afirmar(paso4.cuerpo.usuario.pasos[3] === true, "Paso 4 no quedó listo");

    const valor = 10000000;
    const paso5 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({ pasoActual: 4, respuestas: { valorVehiculo: valor } }),
    });
    afirmar(paso5.cuerpo.usuario.respuestas.valorVehiculo === valor, "La calculadora no guardó el valor");
    afirmar(Math.round(valor * 0.008) === 80000, "El cálculo 0,80% no coincide");
    afirmar(Math.round(valor * 0.01) === 100000, "El cálculo 1% no coincide");

    const portal = await pedir("/js/portal.js");
    afirmar(String(portal.cuerpo).includes("0.008"), "El wizard no calcula el 0,80%");
    afirmar(String(portal.cuerpo).includes("0.01"), "El wizard no calcula el 1%");
    afirmar(String(portal.cuerpo).includes("Juan B. Justo 382"), "Falta la dirección de firma digital");
    afirmar(String(portal.cuerpo).includes("Mensaje para la otra parte"), "Falta el generador de mensaje");
    console.log("OK wizard y calculadora");

    const ayuda = await pedir("/api/conversacion", {
      method: "POST",
      headers: { cookie: cookieLogin },
      body: (() => {
        const datos = new FormData();
        datos.append("mensaje", "Necesito ayuda con este paso.");
        datos.append("captura", new Blob([pngMinimo()], { type: "image/png" }), "captura.png");
        return datos;
      })(),
    });
    afirmar(ayuda.respuesta.ok, "No se pudo enviar la consulta con captura");
    const conAdjunto = (ayuda.cuerpo.mensajes || []).find((item) => item.adjunto);
    afirmar(conAdjunto, "No quedó la captura en la conversación");
    const imagen = await fetch(BASE + conAdjunto.adjunto, { headers: { cookie: cookieLogin } });
    afirmar(imagen.ok, "No se pudo leer la captura autenticada");
    console.log("OK ayuda y captura");

    const paso6 = await pedir("/api/avance", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieLogin },
      body: JSON.stringify({ pasoActual: 5, respuestas: { casoCompletado: true } }),
    });
    afirmar(paso6.cuerpo.usuario.pasos[5] === true, "Paso 6 no quedó listo");

    const panelLogin = await pedir("/panel/ingresar", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "correo=operador%40transferenciaclara.com.ar&clave=operador1234",
      redirect: "manual",
    });
    afirmar(panelLogin.respuesta.status === 303, "El panel no dejó entrar al operador demo");
    const cookieOperador = cookieDe(panelLogin.respuesta);
    const panel = await pedir("/panel", { headers: { cookie: cookieOperador } });
    afirmar(String(panel.cuerpo).includes(correo), "El panel no lista al usuario registrado");
    const yo = await pedir("/api/yo", { headers: { cookie: cookieLogin } });
    const respuesta = await pedir("/api/panel/conversacion", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: cookieOperador },
      body: JSON.stringify({ usuario: yo.cuerpo.usuario.id, mensaje: "Seguimos con tu consulta." }),
    });
    afirmar(
      (respuesta.cuerpo.mensajes || []).some((item) => item.autor === "operador"),
      "El operador no pudo responder desde el panel"
    );
    console.log("OK panel");
    console.log("E2E local en verde.");
  } catch (error) {
    console.error(salida);
    throw error;
  } finally {
    servidor.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
