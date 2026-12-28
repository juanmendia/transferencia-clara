(function () {
  var params = new URLSearchParams(window.location.search);
  var usuarioId = params.get("usuario");
  var caja = document.getElementById("panel-chat");
  var lista = document.getElementById("mensajes");
  var form = document.getElementById("form-operador");
  if (!usuarioId || !caja || !lista || !form) return;

  caja.hidden = false;

  function pintar(usuario, mensajes) {
    var hechos = usuario && usuario.pasos ? usuario.pasos.filter(Boolean).length : 0;
    var paso = usuario && Number.isInteger(usuario.pasoActual) ? usuario.pasoActual + 1 : 1;
    document.getElementById("panel-titulo").textContent = "Consultas de " + (usuario && usuario.nombre ? usuario.nombre : "cliente") + " · Paso " + paso + " de 6 · " + hechos + " listos";
    lista.innerHTML = "";
    (mensajes || []).forEach(function (item) {
      var burbuja = document.createElement("article");
      burbuja.className = "burbuja burbuja-" + item.autor;
      var quien = item.autor === "cliente" ? "Cliente" : item.autor === "operador" ? "Operador" : "Asistente";
      burbuja.innerHTML = "<strong>" + quien + "</strong><p></p>";
      burbuja.querySelector("p").textContent = item.texto || "";
      if (item.adjunto) {
        var img = document.createElement("img");
        img.src = item.adjunto;
        img.alt = "Captura adjuntada en la consulta";
        burbuja.appendChild(img);
      }
      lista.appendChild(burbuja);
    });
    lista.scrollTop = lista.scrollHeight;
  }

  function cargar() {
    fetch("/api/panel/conversacion?usuario=" + encodeURIComponent(usuarioId))
      .then(function (respuesta) { return respuesta.json(); })
      .then(function (datos) { pintar(datos.usuario, datos.mensajes); })
      .catch(function () {});
  }

  form.addEventListener("submit", function (evento) {
    evento.preventDefault();
    fetch("/api/panel/conversacion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario: usuarioId, mensaje: document.getElementById("mensaje").value }),
    })
      .then(function (respuesta) { return respuesta.json(); })
      .then(function () {
        document.getElementById("mensaje").value = "";
        cargar();
      });
  });

  cargar();
  setInterval(cargar, 2500);
})();
