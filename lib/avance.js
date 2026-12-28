"use strict";

const RESPUESTAS_VACIAS = {
  usado: null,
  particulares: null,
  prenda: null,
  firma: null,
  papeles: {
    titulo: false,
    verificacion: false,
    deudas: false,
    datos: false,
  },
  vendedorInicio: false,
  valorVehiculo: null,
  casoCompletado: false,
};

function siNo(valor) {
  if (valor === true || valor === "si") return true;
  if (valor === false || valor === "no") return false;
  return null;
}

function normalizarRespuestas(entrada) {
  const base = JSON.parse(JSON.stringify(RESPUESTAS_VACIAS));
  const datos = entrada && typeof entrada === "object" ? entrada : {};
  base.usado = siNo(datos.usado);
  base.particulares = siNo(datos.particulares);
  base.prenda = siNo(datos.prenda);
  base.firma = datos.firma === "si" || datos.firma === "no" ? datos.firma : null;
  const papeles = datos.papeles && typeof datos.papeles === "object" ? datos.papeles : {};
  base.papeles.titulo = Boolean(papeles.titulo);
  base.papeles.verificacion = Boolean(papeles.verificacion);
  base.papeles.deudas = Boolean(papeles.deudas);
  base.papeles.datos = Boolean(papeles.datos);
  base.vendedorInicio = Boolean(datos.vendedorInicio);
  const valor = Number(datos.valorVehiculo);
  base.valorVehiculo = Number.isFinite(valor) && valor > 0 ? Math.round(valor) : null;
  base.casoCompletado = Boolean(datos.casoCompletado);
  return base;
}

function casoAplica(respuestas) {
  return respuestas.usado === true && respuestas.particulares === true && respuestas.prenda === false;
}

function pasosDesdeRespuestas(respuestas) {
  const papelesListos = Object.values(respuestas.papeles).every(Boolean);
  return [
    casoAplica(respuestas),
    respuestas.firma === "si",
    papelesListos,
    Boolean(respuestas.vendedorInicio),
    Boolean(respuestas.valorVehiculo),
    Boolean(respuestas.casoCompletado),
  ];
}

function pasoActualValido(valor) {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 0 || numero > 5) return 0;
  return numero;
}

function aplicarAvance(usuario, cuerpo) {
  const respuestas = normalizarRespuestas({
    ...(usuario.respuestas || {}),
    ...(cuerpo.respuestas || {}),
    papeles: {
      ...((usuario.respuestas && usuario.respuestas.papeles) || {}),
      ...((cuerpo.respuestas && cuerpo.respuestas.papeles) || {}),
    },
  });
  usuario.respuestas = respuestas;
  usuario.pasos = pasosDesdeRespuestas(respuestas);
  if (cuerpo.pasoActual !== undefined) usuario.pasoActual = pasoActualValido(cuerpo.pasoActual);
  else if (!Number.isInteger(usuario.pasoActual)) usuario.pasoActual = 0;
  return usuario;
}

module.exports = {
  RESPUESTAS_VACIAS,
  normalizarRespuestas,
  casoAplica,
  pasosDesdeRespuestas,
  pasoActualValido,
  aplicarAvance,
};
