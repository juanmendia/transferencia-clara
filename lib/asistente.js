"use strict";

const PASOS = [
  "Verificar si aplica: auto o moto usado, sin prenda, entre particulares. RUNA Ciudadano inicia el 4/1/2027.",
  "Tramitar la firma digital en Santa Rosa: en el Ministerio de Conectividad y Modernización se tramita sin costo según su guía oficial, o en el Colegio de Escribanos consultando el arancel.",
  "Preparar la documentación previa: título, cédula, verificación policial si corresponde, libre deuda e infracciones, y datos de comprador y vendedor.",
  "El vendedor inicia el trámite en RUNA Ciudadano y valida su identidad.",
  "El comprador valida su identidad, acepta y se abona el arancel digital del 0,80%.",
  "Seguimiento hasta la emisión del título digital.",
];

function pasoActual(pasos) {
  const lista = Array.isArray(pasos) ? pasos : [];
  const indice = lista.findIndex((hecho) => !hecho);
  return indice === -1 ? PASOS.length - 1 : indice;
}

function respuestaLocal(consulta, usuario) {
  const texto = String(consulta || "").toLowerCase();
  const indice = pasoActual(usuario && usuario.pasos);
  const paso = PASOS[indice];

  if (/contrase|clave|datos banc|cbu|alias/.test(texto)) {
    return "Por este chat no compartas contraseñas, claves de Mi Argentina o RUNA, ni datos bancarios. Si necesitás avanzar, contame en qué paso estás y te oriento sin esos datos.";
  }

  if (/firma digital|d[oó]nde saco|turno/.test(texto)) {
    return "La firma digital se saca con turno presencial. En Santa Rosa, el Ministerio de Conectividad y Modernización de La Pampa, en Juan B. Justo 382, la tramita sin costo según su guía oficial. El Colegio de Escribanos de La Pampa, en 25 de Mayo 434, informa el arancel por correo al pedir el turno en turno_firma_digital_sr@colegioescribanoslp.org.ar. Cada persona firma con su propia firma digital.";
  }

  if (/arancel|cu[aá]nto sale|0[,.]8|precio del tr[aá]mite|cuesta el tr[aá]mite/.test(texto)) {
    return "El arancel del trámite digital en RUNA Ciudadano es el 0,80% del valor del vehículo, según la Resolución 586/2026. En el registro presencial, el 1%. Ese costo es del trámite oficial, no del acompañamiento. El precio del acompañamiento sigue a definir.";
  }

  if (/prenda/.test(texto)) {
    return "RUNA Ciudadano, para esta modalidad, está pensado para autos y motos usados sin prenda, entre particulares. Si el vehículo tiene prenda, no corresponde seguir como si el caso fuera simple: hay que confirmar la situación en la plataforma oficial. Transferencia Clara no levanta prendas ni hace el trámite en tu nombre.";
  }

  if (/oficial|runa|ministerio de justicia|gestor/.test(texto)) {
    return "Transferencia Clara es un servicio privado de acompañamiento y guía. No es un sitio oficial de RUNA, del Ministerio de Justicia ni del Estado, y no hace el trámite en nombre del cliente. Cada parte entra con su propia identidad y firma con su propia firma digital.";
  }

  if (/agencia|concesionari/.test(texto)) {
    return "Por ahora, la transferencia digital de usados en RUNA Ciudadano está pensada para operaciones entre particulares, no para agencias ni concesionarios. Este acompañamiento tampoco se ofrece a ese tipo de operaciones.";
  }

  if (/este paso|qu[eé] hago|siguiente paso|checklist/.test(texto)) {
    return `Estás en el paso ${indice + 1} de 6: ${paso} Cuando lo completes, marcalo en el checklist. Yo te acompaño con la guía, pero el trámite lo hacés vos.`;
  }

  if (/4\/1\/2027|4 de enero|cu[aá]ndo empieza|arranca/.test(texto)) {
    return "RUNA Ciudadano arranca el 4 de enero de 2027 para transferir autos y motos usados sin prenda entre particulares. El registro presencial sigue como otra opción.";
  }

  return `Te leo. Según tu checklist, el paso actual es el ${indice + 1}: ${paso} Si querés, preguntame por la firma digital, el arancel, una prenda o qué hacer en este paso. Recordá que cada parte valida su identidad y firma por su cuenta.`;
}

async function responderConsulta(consulta, usuario) {
  const url = String(process.env.TRANSFERENCIA_CLARA_MODELO_URL || "").trim();
  if (!url) return null;

  try {
    const respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        consulta,
        usuario: {
          rol: usuario.rol,
          vehiculo: usuario.vehiculo,
          ciudad: usuario.ciudad,
          pasos: usuario.pasos,
          pasoActual: usuario.pasoActual,
        },
      }),
    });
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    const texto = String(datos.respuesta || datos.texto || "").trim();
    return texto || null;
  } catch (error) {
    return null;
  }
}

module.exports = { PASOS, pasoActual, respuestaLocal, responderConsulta };
