(function () {
  var wizard = document.getElementById("wizard");
  var tarjeta = document.getElementById("paso-tarjeta");
  var pills = document.getElementById("pills");
  var progresoTexto = document.getElementById("progreso-texto");
  var progresoBarra = document.getElementById("progreso-barra");
  var barra = document.querySelector(".wizard-progreso .barra");
  var botonAtras = document.getElementById("paso-atras");
  var ayudaAbrir = document.getElementById("ayuda-abrir");
  var ayudaCerrar = document.getElementById("ayuda-cerrar");
  var ayudaCajon = document.getElementById("ayuda-cajon");
  var ayudaFondo = document.getElementById("ayuda-fondo");
  var faqPaso = document.getElementById("faq-paso");
  var lista = document.getElementById("mensajes");
  var form = document.getElementById("form-chat");
  var campo = document.getElementById("mensaje");
  var captura = document.getElementById("captura");
  var estado = document.getElementById("estado-chat");
  if (!wizard || !tarjeta || !form) return;

  var TITULOS = [
    "¿Tu caso aplica a RUNA Ciudadano?",
    "Firma Digital en Santa Rosa",
    "Papeles previos y coordinación",
    "El vendedor inicia en RUNA Ciudadano",
    "El comprador valida y abona el arancel",
    "Seguimiento hasta el título digital",
  ];

  var FAQ = [
    [
      ["¿Cuándo arranca RUNA Ciudadano?", "RUNA Ciudadano arranca el 4 de enero de 2027 para transferir autos y motos usados sin prenda entre particulares. El registro presencial sigue como otra opción."],
      ["¿Qué pasa si el vehículo tiene prenda?", "Esta modalidad está pensada para usados sin prenda. Si hay prenda, no corresponde seguir como si el caso fuera simple: hay que confirmar la situación en la plataforma oficial."],
      ["¿Puede usarlo una agencia o un concesionario?", "No. Por ahora la transferencia digital de usados está pensada para operaciones entre particulares. Este acompañamiento tampoco se ofrece a agencias ni concesionarios."],
      ["¿Transferencia Clara es un sitio oficial?", "No. Es un servicio privado de acompañamiento y guía. No pertenece a RUNA, al Ministerio de Justicia ni a ningún organismo público."],
    ],
    [
      ["¿Dónde saco la firma digital en Santa Rosa?", "Se saca con turno presencial. El Ministerio de Conectividad y Modernización de La Pampa, en Juan B. Justo 382, la tramita sin costo según su guía oficial. El Colegio de Escribanos de La Pampa, en 25 de Mayo 434, informa el arancel por correo al pedir el turno en turno_firma_digital_sr@colegioescribanoslp.org.ar."],
      ["¿La firma digital es gratuita?", "No en todos lados. En el Ministerio de Conectividad y Modernización se tramita sin costo según su guía oficial. El Colegio de Escribanos informa el arancel por correo al pedir el turno."],
      ["¿Puedo firmar por la otra persona?", "No. Cada parte entra con su propia identidad y firma con su propia firma digital."],
    ],
    [
      ["¿Qué papeles conviene tener?", "Título y cédula, verificación policial si corresponde, libre deuda e infracciones, y los datos de comprador y vendedor. Los requisitos pueden variar: confirmá siempre lo que pida la plataforma oficial."],
      ["¿Ustedes certifican deudas o emiten informes?", "No. Te ayudamos a ordenar la revisión. No certificamos deudas ni emitimos informes oficiales."],
    ],
    [
      ["¿Quién inicia el trámite?", "El vendedor. Entra a RUNA Ciudadano con su propia cuenta, valida su identidad y firma con su propia firma digital."],
      ["¿Ustedes entran a la plataforma por mí?", "No. Te guiamos. Cada parte valida su identidad y firma por su cuenta."],
    ],
    [
      ["¿Cuánto sale el arancel digital?", "El arancel del trámite digital es el 0,80% del valor del vehículo, según la Resolución 586/2026. En el registro presencial, el 1%. Ese costo es del trámite oficial, no del acompañamiento. El precio del acompañamiento sigue a definir."],
      ["¿La calculadora es el precio del acompañamiento?", "No. Muestra el arancel oficial del trámite. El acompañamiento de Transferencia Clara tiene precio a definir."],
    ],
    [
      ["¿Hasta cuándo sigue el acompañamiento?", "Hasta que aparece el título digital. Conviene revisar el estado del trámite, que el arancel esté abonado y que el título quede a nombre del comprador."],
      ["¿Qué hago si el título no aparece?", "Revisá en la plataforma oficial el estado del trámite y dejá una consulta acá con una captura, sin claves ni datos bancarios."],
    ],
  ];

  var usuario = null;
  var guardando = Promise.resolve();

  function respuestas() {
    return (usuario && usuario.respuestas) || {};
  }

  function pasoActual() {
    return usuario && Number.isInteger(usuario.pasoActual) ? usuario.pasoActual : 0;
  }

  function casoAplica() {
    var r = respuestas();
    return r.usado === true && r.particulares === true && r.prenda === false;
  }

  function pesos(valor) {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0,
    }).format(valor);
  }

  function leerValor(texto) {
    var limpio = String(texto || "").replace(/[^\d.,]/g, "");
    if (!limpio) return null;
    if (limpio.indexOf(",") >= 0) limpio = limpio.replace(/\./g, "").replace(",", ".");
    else limpio = limpio.replace(/\./g, "");
    var numero = Number(limpio);
    return Number.isFinite(numero) && numero > 0 ? Math.round(numero) : null;
  }

  function el(tag, attrs, hijos) {
    var nodo = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (clave) {
      if (clave === "text") nodo.textContent = attrs[clave];
      else if (clave === "html") nodo.innerHTML = attrs[clave];
      else if (clave.slice(0, 2) === "on") nodo.addEventListener(clave.slice(2), attrs[clave]);
      else if (attrs[clave] === false || attrs[clave] == null) return;
      else nodo.setAttribute(clave, attrs[clave] === true ? "" : attrs[clave]);
    });
    (hijos || []).forEach(function (hijo) {
      if (hijo) nodo.appendChild(hijo);
    });
    return nodo;
  }

  function boton(texto, clase, alClick, extra) {
    return el("button", Object.assign({ type: "button", class: clase || "boton", text: texto, onclick: alClick }, extra || {}));
  }

  function copiar(texto, botonNodo) {
    function listo() {
      var original = botonNodo.textContent;
      botonNodo.textContent = "Copiado";
      setTimeout(function () { botonNodo.textContent = original; }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(listo).catch(function () { respaldo(); });
    } else respaldo();
    function respaldo() {
      var area = document.createElement("textarea");
      area.value = texto;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      listo();
    }
  }

  function guardar(parcial) {
    guardando = guardando.then(function () {
      return fetch("/api/avance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parcial),
      }).then(function (respuesta) { return respuesta.json(); }).then(function (datos) {
        if (datos.usuario) usuario = datos.usuario;
        pintarProgreso();
      });
    }).catch(function () {});
    return guardando;
  }

  function irA(indice) {
    var destino = Math.max(0, Math.min(5, indice));
    guardar({ pasoActual: destino }).then(pintar);
  }

  function pintarProgreso() {
    var actual = pasoActual();
    var hechos = (usuario.pasos || []).filter(Boolean).length;
    progresoTexto.textContent = "Paso " + (actual + 1) + " de 6";
    progresoBarra.style.width = (hechos / 6) * 100 + "%";
    if (barra) barra.setAttribute("aria-valuenow", String(hechos));
    pills.innerHTML = "";
    TITULOS.forEach(function (titulo, indice) {
      var clases = "pill";
      if (indice === actual) clases += " esta-actual";
      if (usuario.pasos && usuario.pasos[indice]) clases += " esta-listo";
      pills.appendChild(boton(String(indice + 1), clases, function () { irA(indice); }, {
        "aria-label": "Paso " + (indice + 1) + ": " + titulo,
        "aria-current": indice === actual ? "step" : null,
      }));
    });
    botonAtras.disabled = actual === 0;
    pintarFaq();
  }

  function preguntaSiNo(clave, etiqueta) {
    var valor = respuestas()[clave];
    var grupo = el("div", { class: "pregunta" }, [
      el("p", { class: "pregunta-texto", text: etiqueta }),
      el("div", { class: "si-no" }, [
        boton("Sí", "boton-grande" + (valor === true ? " esta-elegido" : ""), function () {
          var cambio = {};
          cambio[clave] = true;
          guardar({ respuestas: cambio, pasoActual: pasoActual() }).then(pintar);
        }),
        boton("No", "boton-grande" + (valor === false ? " esta-elegido" : ""), function () {
          var cambio = {};
          cambio[clave] = false;
          guardar({ respuestas: cambio, pasoActual: pasoActual() }).then(pintar);
        }),
      ]),
    ]);
    return grupo;
  }

  function veredictoPaso1() {
    var r = respuestas();
    if (r.usado == null || r.particulares == null || r.prenda == null) return null;
    if (casoAplica()) {
      return el("div", { class: "veredicto veredicto-ok" }, [
        el("p", { text: "Tu caso aplica a RUNA Ciudadano desde el 4/1/2027" }),
        boton("Seguir al paso 2", "boton", function () { irA(1); }),
      ]);
    }
    var avisos = [];
    if (r.usado === false) avisos.push("Esta modalidad está pensada para autos y motos usados.");
    if (r.particulares === false) avisos.push("Si interviene una agencia o un concesionario, no corresponde la modalidad simple entre particulares.");
    if (r.prenda === true) avisos.push("Si el vehículo tiene prenda, no corresponde la modalidad simple. Hay que confirmar la situación en la plataforma oficial.");
    return el("div", { class: "veredicto veredicto-alerta" }, [
      el("p", { text: avisos.join(" ") }),
    ]);
  }

  function tarjetaCopia(titulo, detalle, valor, etiqueta) {
    var accion = boton(etiqueta, "boton boton-secundario", function () { copiar(valor, accion); });
    return el("article", { class: "tarjeta-copia" }, [
      el("h3", { text: titulo }),
      el("p", { text: detalle }),
      el("p", { class: "dato-copia", text: valor }),
      accion,
    ]);
  }

  function itemsPapeles() {
    var esVendedor = wizard.getAttribute("data-rol") === "vendedor";
    var vehiculo = wizard.getAttribute("data-vehiculo") || "vehículo";
    if (esVendedor) {
      return [
        ["titulo", "Título y cédula del " + vehiculo + " a tu nombre"],
        ["verificacion", "Verificación policial, si corresponde"],
        ["deudas", "Libre deuda e infracciones"],
        ["datos", "Datos del comprador y acuerdo sobre el precio"],
      ];
    }
    return [
      ["titulo", "Pedir y revisar título y cédula del " + vehiculo],
      ["verificacion", "Verificación policial, si corresponde o si la pedís"],
      ["deudas", "Pedir libre deuda e infracciones"],
      ["datos", "Datos del vendedor y acuerdo sobre el precio"],
    ];
  }

  function mensajeOtraParte() {
    var esVendedor = wizard.getAttribute("data-rol") === "vendedor";
    var vehiculo = wizard.getAttribute("data-vehiculo") || "vehículo";
    if (esVendedor) {
      return "Hola. Para avanzar con la transferencia del " + vehiculo + " usado, necesito que prepares: tu DNI, tu firma digital, un correo y un celular a los que puedas acceder, y que confirmemos el precio y quién paga cada gasto. Yo junto el título, la cédula, el libre deuda y las infracciones. Cada uno entra con su propia cuenta y firma con su propia firma digital.";
    }
    return "Hola. Para avanzar con la compra del " + vehiculo + " usado, ¿me pasás el título, la cédula, el libre deuda de patentes y las infracciones? Si corresponde, también la verificación policial. Yo preparo mi DNI, mi firma digital y un correo y un celular a los que pueda acceder. Cada uno entra con su propia cuenta y firma con su propia firma digital.";
  }

  function pintarPaso1() {
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 1 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[0] }));
    tarjeta.appendChild(el("p", { text: "Respondé estas tres preguntas. El veredicto aparece al toque." }));
    tarjeta.appendChild(preguntaSiNo("usado", "¿Es auto o moto usado?"));
    tarjeta.appendChild(preguntaSiNo("particulares", "¿Es entre particulares, sin agencia?"));
    tarjeta.appendChild(preguntaSiNo("prenda", "¿Tiene prenda?"));
    var veredicto = veredictoPaso1();
    if (veredicto) tarjeta.appendChild(veredicto);
  }

  function pintarPaso2() {
    var firma = respuestas().firma;
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 2 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[1] }));
    tarjeta.appendChild(el("p", { class: "pregunta-texto", text: "¿Ya tenés Firma Digital?" }));
    tarjeta.appendChild(el("div", { class: "si-no" }, [
      boton("Sí, ya la tengo", "boton-grande" + (firma === "si" ? " esta-elegido" : ""), function () {
        guardar({ respuestas: { firma: "si" }, pasoActual: 2 }).then(pintar);
      }),
      boton("No, necesito sacarla", "boton-grande" + (firma === "no" ? " esta-elegido" : ""), function () {
        guardar({ respuestas: { firma: "no" }, pasoActual: 1 }).then(pintar);
      }),
    ]));
    if (firma === "si") {
      tarjeta.appendChild(el("div", { class: "veredicto veredicto-ok" }, [
        el("p", { text: "Listo: este paso quedó marcado. Cada parte firma con su propia firma digital." }),
        boton("Seguir al paso 3", "boton", function () { irA(2); }),
      ]));
    }
    if (firma === "no") {
      tarjeta.appendChild(el("p", { text: "Se saca con turno presencial. El costo no es el mismo en todos lados." }));
      tarjeta.appendChild(el("div", { class: "grilla-copias" }, [
        tarjetaCopia(
          "Ministerio de Conectividad y Modernización de La Pampa",
          "Juan B. Justo 382. Tramitación sin costo según su guía oficial.",
          "Juan B. Justo 382, Santa Rosa, La Pampa",
          "Copiar dirección"
        ),
        tarjetaCopia(
          "Colegio de Escribanos de La Pampa",
          "25 de Mayo 434. Informa el arancel por correo al pedir turno.",
          "turno_firma_digital_sr@colegioescribanoslp.org.ar",
          "Copiar correo"
        ),
      ]));
      tarjeta.appendChild(boton("Ya la saqué", "boton", function () {
        guardar({ respuestas: { firma: "si" }, pasoActual: 2 }).then(pintar);
      }));
    }
  }

  function pintarPaso3() {
    var papeles = respuestas().papeles || {};
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 3 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[2] }));
    tarjeta.appendChild(el("p", { text: wizard.getAttribute("data-rol") === "vendedor"
      ? "Marcá lo que ya tenés listo como vendedor."
      : "Marcá lo que ya revisaste como comprador." }));
    itemsPapeles().forEach(function (item) {
      var hecho = Boolean(papeles[item[0]]);
      tarjeta.appendChild(boton(item[1], "item-tactil" + (hecho ? " esta-listo" : ""), function () {
        var cambio = { papeles: {} };
        cambio.papeles[item[0]] = !hecho;
        guardar({ respuestas: cambio, pasoActual: 2 }).then(pintar);
      }, { "aria-pressed": hecho ? "true" : "false" }));
    });
    var texto = mensajeOtraParte();
    var caja = el("div", { class: "mensaje-generado" }, [
      el("h3", { text: "Mensaje para la otra parte" }),
      el("p", { id: "texto-otra-parte", text: texto }),
    ]);
    var copiarBtn = boton("Copiar texto", "boton", function () { copiar(texto, copiarBtn); });
    caja.appendChild(copiarBtn);
    tarjeta.appendChild(caja);
    if (Object.keys(papeles).length && itemsPapeles().every(function (item) { return papeles[item[0]]; })) {
      tarjeta.appendChild(boton("Seguir al paso 4", "boton", function () { irA(3); }));
    }
  }

  function pintarPaso4() {
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 4 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[3] }));
    var listaPasos = el("ol", { class: "subpasos" }, [
      el("li", { text: "El vendedor entra a RUNA Ciudadano con su propia cuenta." }),
      el("li", { text: "Valida su identidad en la plataforma." }),
      el("li", { text: "Inicia la transferencia y firma con su propia firma digital." }),
    ]);
    tarjeta.appendChild(listaPasos);
    tarjeta.appendChild(el("div", { class: "nota" }, [
      el("p", { text: "El vendedor entra con su propia cuenta, valida su identidad y firma con su propia firma digital. Nadie puede hacerlo en su lugar." }),
    ]));
    if (wizard.getAttribute("data-rol") === "comprador") {
      tarjeta.appendChild(el("p", { text: "Como comprador, esperás a que el vendedor inicie. Después vas a validar tu parte en el paso siguiente." }));
    }
    if (respuestas().vendedorInicio) {
      tarjeta.appendChild(el("div", { class: "veredicto veredicto-ok" }, [
        el("p", { text: "Este paso quedó marcado." }),
        boton("Seguir al paso 5", "boton", function () { irA(4); }),
      ]));
    } else {
      tarjeta.appendChild(boton(
        wizard.getAttribute("data-rol") === "vendedor" ? "Ya inicié el trámite" : "El vendedor ya inició el trámite",
        "boton",
        function () {
          guardar({ respuestas: { vendedorInicio: true }, pasoActual: 4 }).then(pintar);
        }
      ));
    }
  }

  function pintarCalculadora(valorInicial) {
    var campoValor = el("input", {
      id: "valor-vehiculo",
      type: "text",
      inputmode: "numeric",
      placeholder: "$12.000.000",
      value: valorInicial ? String(valorInicial) : "",
      "aria-describedby": "ayuda-calculadora",
    });
    var resultado = el("div", { id: "resultado-arancel", class: "resultado-arancel" });
    function actualizar() {
      var valor = leerValor(campoValor.value);
      resultado.innerHTML = "";
      if (!valor) {
        resultado.appendChild(el("p", { text: "Ingresá el valor estimado del vehículo para ver el arancel." }));
        return;
      }
      var digital = Math.round(valor * 0.008);
      var presencial = Math.round(valor * 0.01);
      resultado.appendChild(el("p", { text: "Arancel digital RUNA (0,80%, Res. 586/2026): " + pesos(digital) }));
      resultado.appendChild(el("p", { text: "Arancel presencial (1%): " + pesos(presencial) }));
      resultado.appendChild(el("p", { class: "ahorro", text: "Ahorro estimado: " + pesos(presencial - digital) }));
    }
    campoValor.addEventListener("input", function () {
      actualizar();
      var valor = leerValor(campoValor.value);
      if (valor) guardar({ respuestas: { valorVehiculo: valor }, pasoActual: 4 });
    });
    actualizar();
    return el("div", { class: "calculadora" }, [
      el("label", { for: "valor-vehiculo", text: "Valor estimado del vehículo" }),
      campoValor,
      el("p", { id: "ayuda-calculadora", class: "ayuda", text: "Este es el arancel oficial del trámite, no el precio del acompañamiento. Precio a definir." }),
      resultado,
    ]);
  }

  function pintarPaso5() {
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 5 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[4] }));
    tarjeta.appendChild(el("p", { text: "El comprador valida su identidad, acepta la transferencia y se abona el arancel. Cada parte sigue usando su propia cuenta y su propia firma digital." }));
    tarjeta.appendChild(pintarCalculadora(respuestas().valorVehiculo));
    tarjeta.appendChild(boton("Seguir al paso 6", "boton", function () { irA(5); }));
  }

  function pintarPaso6() {
    tarjeta.appendChild(el("p", { class: "kicker", text: "Paso 6 de 6" }));
    tarjeta.appendChild(el("h2", { text: TITULOS[5] }));
    tarjeta.appendChild(el("ul", { class: "lista-limpia" }, [
      el("li", { text: "Revisá que el trámite figure en curso en la plataforma oficial." }),
      el("li", { text: "Confirmá que el comprador aceptó y que el arancel quedó abonado." }),
      el("li", { text: "Seguí hasta que el título digital aparezca a nombre del comprador." }),
      el("li", { text: "Si algo no cierra, dejá una consulta con una captura, sin claves ni datos bancarios." }),
    ]));
    if (respuestas().casoCompletado) {
      tarjeta.appendChild(el("div", { class: "veredicto veredicto-ok" }, [
        el("p", { text: "Caso completado. El acompañamiento queda cerrado cuando el título digital ya está visible." }),
      ]));
    } else {
      tarjeta.appendChild(boton("Confirmar caso completado", "boton", function () {
        guardar({ respuestas: { casoCompletado: true }, pasoActual: 5 }).then(pintar);
      }));
    }
  }

  function pintar() {
    if (!usuario) return;
    tarjeta.innerHTML = "";
    pintarProgreso();
    [pintarPaso1, pintarPaso2, pintarPaso3, pintarPaso4, pintarPaso5, pintarPaso6][pasoActual()]();
  }

  function pintarFaq() {
    faqPaso.innerHTML = "";
    (FAQ[pasoActual()] || []).forEach(function (item) {
      var detalle = el("details", {}, [
        el("summary", { text: item[0] }),
        el("p", { text: item[1] }),
      ]);
      faqPaso.appendChild(detalle);
    });
  }

  function pintarMensajes(mensajes) {
    lista.innerHTML = "";
    (mensajes || []).forEach(function (item) {
      var burbuja = el("article", { class: "burbuja burbuja-" + item.autor });
      var quien = item.autor === "cliente" ? "Vos" : item.autor === "operador" ? "Operador" : "Asistente";
      burbuja.appendChild(el("strong", { text: quien }));
      burbuja.appendChild(el("p", { text: item.texto || "" }));
      if (item.adjunto) {
        var img = document.createElement("img");
        img.src = item.adjunto;
        img.alt = "Captura adjuntada";
        burbuja.appendChild(img);
      }
      lista.appendChild(burbuja);
    });
    lista.scrollTop = lista.scrollHeight;
  }

  function cargarMensajes() {
    fetch("/api/conversacion")
      .then(function (respuesta) { return respuesta.json(); })
      .then(function (datos) { pintarMensajes(datos.mensajes); })
      .catch(function () {});
  }

  function abrirAyuda() {
    ayudaCajon.hidden = false;
    ayudaFondo.hidden = false;
    ayudaAbrir.setAttribute("aria-expanded", "true");
    pintarFaq();
    cargarMensajes();
    campo.focus();
  }

  function cerrarAyuda() {
    ayudaCajon.hidden = true;
    ayudaFondo.hidden = true;
    ayudaAbrir.setAttribute("aria-expanded", "false");
    ayudaAbrir.focus();
  }

  function enviarConsulta() {
    var datos = new FormData();
    datos.append("mensaje", campo.value);
    if (captura.files[0]) datos.append("captura", captura.files[0]);
    estado.textContent = "Enviando…";
    fetch("/api/conversacion", { method: "POST", body: datos })
      .then(function (respuesta) { return respuesta.json().then(function (cuerpo) { return { ok: respuesta.ok, cuerpo: cuerpo }; }); })
      .then(function (resultado) {
        if (!resultado.ok) {
          estado.textContent = resultado.cuerpo.error || "No se pudo enviar la consulta.";
          return;
        }
        campo.value = "";
        captura.value = "";
        estado.textContent = "Consulta guardada. El operador puede responder desde el panel.";
        pintarMensajes(resultado.cuerpo.mensajes);
      })
      .catch(function () { estado.textContent = "No se pudo enviar la consulta."; });
  }

  botonAtras.addEventListener("click", function () { irA(pasoActual() - 1); });
  ayudaAbrir.addEventListener("click", abrirAyuda);
  ayudaCerrar.addEventListener("click", cerrarAyuda);
  ayudaFondo.addEventListener("click", cerrarAyuda);
  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && !ayudaCajon.hidden) cerrarAyuda();
  });

  campo.addEventListener("keydown", function (evento) {
    if (evento.key === "Enter" && !evento.shiftKey) {
      evento.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", function (evento) {
    evento.preventDefault();
    enviarConsulta();
  });

  fetch("/api/yo")
    .then(function (respuesta) { return respuesta.json(); })
    .then(function (datos) {
      usuario = datos.usuario;
      pintar();
    })
    .catch(function () {
      tarjeta.textContent = "No se pudo cargar tu avance. Recargá la página.";
    });

  setInterval(function () {
    if (!ayudaCajon.hidden) cargarMensajes();
  }, 2500);
})();
