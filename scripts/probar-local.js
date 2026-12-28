"use strict";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";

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
  const cuerpo = tipo.includes("application/json") ? await respuesta.json() : await respuesta.text();
  return { respuesta, cuerpo };
}

async function main() {
  const paginas = [
    ["/", "Transferencia Clara"],
    ["/como-funciona", "Cómo funciona"],
    ["/firma-digital", "Firma digital"],
    ["/checklist", "Checklist"],
    ["/preguntas-frecuentes", "Preguntas frecuentes"],
    ["/contacto", "El acompañamiento se hace en el portal"],
    ["/aviso-legal", "Aviso legal"],
    ["/registro", "Creá tu cuenta"],
    ["/ingresar", "Entrar con la cuenta demo"],
  ];

  for (const [ruta, marca] of paginas) {
    const { respuesta, cuerpo } = await pedir(ruta);
    afirmar(respuesta.ok, `${ruta} no cargó: ${respuesta.status}`);
    afirmar(String(cuerpo).includes(marca), `${ruta} no muestra "${marca}"`);
    afirmar(String(cuerpo).includes("Servicio privado e independiente"), `${ruta} no muestra el aviso`);
    afirmar(String(cuerpo).includes("/img/simbolo-claro.svg"), `${ruta} no usa el logo nuevo`);
    const texto = String(cuerpo).toLowerCase();
    afirmar(!texto.includes(["whats", "app"].join("")), `${ruta} todavía menciona un canal de mensajería no permitido`);
    afirmar(!texto.includes(["video", "llamada"].join("")), `${ruta} todavía menciona un canal de video no permitido`);
    afirmar(!texto.includes("gestoría") && !texto.includes("gestoria"), `${ruta} usa un término no permitido`);
    afirmar(!texto.includes("firma digital es gratuita"), `${ruta} dice que la firma es gratuita`);
    console.log(`OK página ${ruta}`);
  }

  const inicio = await pedir("/");
  afirmar(String(inicio.cuerpo).includes("Precio a definir"), "Falta el placeholder de precio");
  afirmar(String(inicio.cuerpo).includes("0,80%"), "Falta el arancel digital");
  afirmar(String(inicio.cuerpo).includes("4 de enero de 2027") || String(inicio.cuerpo).includes("4/1/2027"), "Falta la fecha de RUNA");

  const css = await pedir("/css/styles.css");
  afirmar(css.respuesta.ok && String(css.cuerpo).includes("#9a4e24"), "No se sirvió la paleta");
  const fuente = await fetch(BASE + "/fonts/source-serif-4-latin.woff2");
  afirmar(fuente.ok, "No se sirvió la fuente local");
  const logo = await pedir("/img/marca.svg");
  afirmar(String(logo.cuerpo).includes("#1E3A4C") && String(logo.cuerpo).includes("#9A4E24"), "El logo no usa la paleta");

  const login = await pedir("/ingresar", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "correo=demo%40transferenciaclara.com.ar&clave=demo1234",
    redirect: "manual",
  });
  afirmar(login.respuesta.status === 303, "El login demo no redirigió");
  const cookie = cookieDe(login.respuesta);
  afirmar(cookie.startsWith("tc_sesion="), "No se creó la cookie de sesión");
  afirmar((login.respuesta.headers.get("set-cookie") || "").toLowerCase().includes("httponly"), "La cookie no es HttpOnly");

  const sala = await pedir("/mi-transferencia", { headers: { cookie } });
  afirmar(sala.respuesta.ok, "No abrió Mi transferencia");
  afirmar(String(sala.cuerpo).includes("Mi transferencia"), "La sala no muestra el título");
  afirmar(String(sala.cuerpo).includes("Paso 1 de 6") || String(sala.cuerpo).includes("de 6"), "La sala no muestra el avance");
  afirmar(String(sala.cuerpo).includes("¿Te trabaste? Ayuda y consultas"), "Falta el botón de ayuda");
  afirmar(String(sala.cuerpo).includes("Nunca compartas contraseñas"), "Falta el aviso de la ayuda");
  afirmar(String(sala.cuerpo).includes("próxima etapa"), "Falta la nota de la IA posterior");

  const avance = await pedir("/api/avance", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({
      pasoActual: 1,
      respuestas: { usado: true, particulares: true, prenda: false, firma: "si", valorVehiculo: 12000000 },
    }),
  });
  afirmar(avance.respuesta.ok && avance.cuerpo.usuario.pasos[0] === true, "No se guardó el paso 1");
  afirmar(avance.cuerpo.usuario.pasos[1] === true, "No se guardó la firma digital");
  afirmar(avance.cuerpo.usuario.respuestas.valorVehiculo === 12000000, "No se guardó el valor del vehículo");
  afirmar(avance.cuerpo.usuario.pasoActual === 1, "No se guardó el paso actual");

  const antes = await pedir("/api/conversacion", { headers: { cookie } });
  const cantidadAntes = (antes.cuerpo.mensajes || []).length;
  const chat = await pedir("/api/conversacion", {
    method: "POST",
    headers: { cookie },
    body: (() => {
      const datos = new FormData();
      datos.append("mensaje", "¿Cuánto sale el arancel?");
      return datos;
    })(),
  });
  afirmar(chat.respuesta.ok, "La consulta no se guardó");
  const nuevos = (chat.cuerpo.mensajes || []).slice(cantidadAntes);
  afirmar(nuevos.some((item) => item.autor === "cliente" && item.texto.includes("¿Cuánto sale el arancel?")), "No quedó el mensaje del cliente");
  afirmar(!nuevos.some((item) => item.autor === "asistente"), "La consulta recibió una respuesta automática");

  const panelLogin = await pedir("/panel/ingresar", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "correo=operador%40transferenciaclara.com.ar&clave=operador1234",
    redirect: "manual",
  });
  afirmar(panelLogin.respuesta.status === 303, "El operador no pudo entrar al panel");
  const cookieOperador = cookieDe(panelLogin.respuesta);
  const panel = await pedir("/panel", { headers: { cookie: cookieOperador } });
  afirmar(String(panel.cuerpo).includes("Panel de seguimiento"), "El panel no cargó");
  afirmar(String(panel.cuerpo).includes("demo@transferenciaclara.com.ar"), "El panel no muestra la cuenta demo");
  afirmar(String(panel.cuerpo).includes("de 6"), "El panel no muestra el avance de los 6 pasos");

  const yo = await pedir("/api/yo", { headers: { cookie } });
  const respuestaOperador = await pedir("/api/panel/conversacion", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: cookieOperador },
    body: JSON.stringify({ usuario: yo.cuerpo.usuario.id, mensaje: "Recibimos tu consulta." }),
  });
  afirmar(respuestaOperador.respuesta.ok, "El operador no pudo responder");
  afirmar((respuestaOperador.cuerpo.mensajes || []).some((item) => item.autor === "operador" && item.texto === "Recibimos tu consulta."), "La respuesta del operador no quedó guardada");

  console.log("Todas las pruebas locales pasaron.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
