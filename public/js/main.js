(function () {
  var boton = document.querySelector("[data-menu-boton]");
  var menu = document.querySelector("[data-menu]");
  if (!boton || !menu) return;

  function cerrar() {
    menu.classList.remove("esta-abierto");
    boton.setAttribute("aria-expanded", "false");
  }

  boton.addEventListener("click", function () {
    var abierto = menu.classList.toggle("esta-abierto");
    boton.setAttribute("aria-expanded", abierto ? "true" : "false");
  });

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape") cerrar();
  });

  menu.querySelectorAll("a").forEach(function (enlace) {
    enlace.addEventListener("click", cerrar);
  });
})();

(function () {
  var casillas = document.querySelectorAll(".checklist input[type='checkbox']");
  if (!casillas.length) return;

  casillas.forEach(function (casilla) {
    var clave = "transferencia-clara:" + casilla.id;
    casilla.checked = localStorage.getItem(clave) === "1";
    casilla.addEventListener("change", function () {
      localStorage.setItem(clave, casilla.checked ? "1" : "0");
    });
  });
})();
