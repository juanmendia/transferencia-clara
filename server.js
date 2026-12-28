"use strict";

const crypto = require("crypto");
const path = require("path");
const express = require("express");
const multer = require("multer");
const auth = require("./lib/auth");
const datos = require("./lib/datos");
const { responderConsulta } = require("./lib/asistente");
const { aplicarAvance } = require("./lib/avance");
const { asegurarUploads } = require("./lib/almacen");
const { modoDemo, enProduccion } = require("./lib/config");

const app = express();
const PUERTO = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const TAMANO_MAXIMO = 2 * 1024 * 1024;
let preparacion = null;

const NAV = [
  { href: "/", label: "Inicio" },
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/firma-digital", label: "Firma digital" },
  { href: "/checklist", label: "Checklist" },
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
  { href: "/contacto", label: "Contacto" },
];

const subir = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO, files: 1 },
});

app.set("trust proxy", 1);
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use(async (req, res, next) => {
  try {
    await preparar();
    next();
  } catch (error) {
    next(error);
  }
});

function escapar(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function texto(valor) {
  return String(valor ?? "").trim().replace(/\s+/g, " ");
}

function textoLibre(valor) {
  return String(valor ?? "").replace(/\r\n/g, "\n").trim();
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function nombreCapturaValido(nombre) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|webp)$/i.test(
    String(nombre || "")
  );
}

function tipoDesdeNombre(nombre) {
  if (String(nombre).endsWith(".png")) return "image/png";
  if (String(nombre).endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

function layout({ titulo, descripcion, ruta, contenido, interno, usuario, scripts = "" }) {
  const enlaces = NAV.map((item) => {
    const actual = item.href === ruta ? ' aria-current="page"' : "";
    return `<a href="${item.href}"${actual}>${item.label}</a>`;
  }).join("");

  const acciones = usuario
    ? `${
        usuario.tipo === "operador"
          ? `<a href="/panel"${ruta === "/panel" ? ' aria-current="page"' : ""}>Panel</a>`
          : `<a href="/mi-transferencia"${ruta === "/mi-transferencia" ? ' aria-current="page"' : ""}>Mi transferencia</a>`
      }
       <form class="salir" method="post" action="/salir"><button type="submit">Salir</button></form>`
    : `<a href="/ingresar"${ruta === "/ingresar" ? ' aria-current="page"' : ""}>Ingresar</a>
       <a class="boton" href="/registro">Crear cuenta</a>`;

  return `<!DOCTYPE html>
<html lang="es-AR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapar(titulo)}</title>
  <meta name="description" content="${escapar(descripcion)}">
  <meta name="robots" content="${interno ? "noindex, nofollow" : "index, follow"}">
  <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>
  <a class="saltar" href="#contenido">Saltar al contenido</a>
  <div class="aviso-privado" role="note">
    <p><strong>Servicio privado e independiente.</strong> Transferencia Clara no es un sitio oficial de RUNA, del Ministerio de Justicia ni de ningún organismo público.</p>
  </div>
  <header class="cabecera">
    <div class="cabecera-inner">
      <a class="marca" href="/">
        <img src="/img/simbolo-claro.svg" width="44" height="44" alt="Transferencia Clara">
        <span class="marca-texto">
          <strong>Transferencia Clara</strong>
          <span>Santa Rosa, La Pampa</span>
        </span>
      </a>
      <button class="menu-boton" type="button" data-menu-boton aria-expanded="false" aria-controls="menu-principal">Menú</button>
      <nav class="menu" id="menu-principal" data-menu aria-label="Principal">
        ${enlaces}
        ${acciones}
      </nav>
    </div>
  </header>
  <main id="contenido">
    ${contenido}
  </main>
  <footer class="pie">
    <div class="pie-inner">
      <div class="pie-marca">
        <img src="/img/simbolo-oscuro.svg" width="44" height="44" alt="Transferencia Clara">
        <strong>Transferencia Clara</strong>
      </div>
      <p>Servicio privado de acompañamiento para particulares de Santa Rosa, La Pampa.</p>
      <p>Servicio privado e independiente. Cada persona entra a la plataforma con su propia identidad y firma con su propia firma digital. No hacemos el trámite en nombre de nadie.</p>
      <nav class="pie-nav" aria-label="Pie de página">
        <a href="/aviso-legal">Aviso legal</a>
        <a href="/preguntas-frecuentes">Preguntas frecuentes</a>
        <a href="/registro">Crear cuenta</a>
        <a href="/panel">Panel</a>
      </nav>
    </div>
  </footer>
  <script src="/js/main.js"></script>
  ${scripts}
</body>
</html>`;
}

function paginaInicio(usuario) {
  return layout({
    titulo: "Transferencia Clara | Acompañamiento en Santa Rosa, La Pampa",
    descripcion:
      "Acompañamiento para particulares de Santa Rosa, La Pampa, que venden o compran un auto o una moto usada y quieren hacer la transferencia digital.",
    ruta: "/",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor hero-grid">
          <div>
            <p class="kicker">Santa Rosa, La Pampa</p>
            <h1>Acompañamiento claro para transferir un usado entre particulares</h1>
            <p class="bajada">Si vendés o comprás un auto o una moto usada, te guiamos desde el portal web de Transferencia Clara. El trámite lo hace cada persona, con su propia identidad y su propia firma digital.</p>
            <div class="acciones">
              <a class="boton" href="/registro">Crear mi cuenta</a>
              <a class="boton boton-secundario" href="/como-funciona">Ver cómo funciona</a>
            </div>
          </div>
          <img src="/img/hero-acompanamiento.svg" width="640" height="480" alt="Ilustración de vendedor y comprador particular, cada uno con su propia firma digital">
        </div>
      </section>

      <section class="seccion seccion-alt">
        <div class="contenedor">
          <h2>Para quién es</h2>
          <p>El acompañamiento está pensado para personas particulares: quien vende y quien compra. RUNA Ciudadano, para autos y motos usados sin prenda entre particulares, arranca el 4 de enero de 2027. Este servicio no se ofrece a agencias ni concesionarios.</p>
          <div class="grilla-2">
            <article class="tarjeta">
              <h3>Si vendés</h3>
              <p>Te ayudamos a ordenar documentos, revisar deudas habituales y entender qué tenés que hacer vos, desde el inicio hasta la firma.</p>
            </article>
            <article class="tarjeta">
              <h3>Si comprás</h3>
              <p>Te acompañamos para revisar lo que conviene mirar antes de avanzar, completar tu parte y seguir el trámite hasta que aparezca el título digital.</p>
            </article>
          </div>
        </div>
      </section>

      <section class="seccion">
        <div class="contenedor">
          <h2>Qué incluye el acompañamiento</h2>
          <div class="grilla-3">
            <article class="tarjeta">
              <h3>Guía paso a paso</h3>
              <p>Una explicación simple del recorrido, separando lo que hace el vendedor y lo que hace el comprador.</p>
            </article>
            <article class="tarjeta">
              <h3>Firma digital</h3>
              <p>Ayuda para prepararte y pedir el turno presencial. En Santa Rosa, el Ministerio de Conectividad y Modernización de La Pampa (Juan B. Justo 382) la tramita sin costo según su guía oficial. El Colegio de Escribanos de La Pampa (25 de Mayo 434) informa el arancel por correo al pedir el turno.</p>
            </article>
            <article class="tarjeta">
              <h3>Asistente en el portal</h3>
              <p>En Mi transferencia avanzás por seis pasos, con tu avance guardado en tu cuenta.</p>
            </article>
            <article class="tarjeta">
              <h3>Ayuda en cada paso</h3>
              <p>Si te trabás, abrís la ayuda del paso actual, dejás una consulta o adjuntás una captura, sin salir del sitio.</p>
            </article>
            <article class="tarjeta">
              <h3>Seguimiento</h3>
              <p>Te acompañamos hasta que aparece el título digital, sin reemplazar tu intervención en el trámite.</p>
            </article>
            <article class="tarjeta">
              <h3>Precio del servicio</h3>
              <p class="placeholder">Precio a definir</p>
              <p>El arancel del trámite digital lo cobra la plataforma oficial: 0,80% del valor del vehículo, según la Resolución 586/2026, frente al 1% del registro presencial.</p>
            </article>
          </div>
        </div>
      </section>

      <section class="seccion seccion-alt">
        <div class="contenedor">
          <h2>Qué no hacemos</h2>
          <div class="nota">
            <p>No entramos a la plataforma por vos, no usamos tu firma digital y no presentamos el trámite en tu nombre. Cada parte tiene que validar su identidad y firmar por su cuenta. Transferencia Clara es un servicio privado de acompañamiento y guía.</p>
          </div>
          <div class="acciones">
            <a class="boton" href="/registro">Quiero que me acompañen</a>
            <a class="boton boton-secundario" href="/aviso-legal">Leer el aviso legal</a>
          </div>
        </div>
      </section>
    `,
  });
}

function paginaComoFunciona(usuario) {
  return layout({
    titulo: "Cómo funciona el acompañamiento | Transferencia Clara",
    descripcion:
      "Pasos del acompañamiento y explicación simple de la transferencia digital de un usado entre particulares en Santa Rosa, La Pampa.",
    ruta: "/como-funciona",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Cómo funciona</p>
          <h1>Primero el acompañamiento. Después, lo que hace cada parte en el trámite.</h1>
          <p class="bajada">Transferencia Clara te guía desde el portal web. El trámite digital lo inicia y lo completa cada particular, con validación de identidad y firma digital propia.</p>
        </div>
      </section>

      <section class="seccion">
        <div class="contenedor">
          <h2>Pasos del acompañamiento</h2>
          <div class="pasos">
            <article class="tarjeta paso">
              <span class="numero" aria-hidden="true">1</span>
              <div>
                <h3>Creás tu cuenta</h3>
                <p>Te registrás e indicás si sos vendedor o comprador, si se trata de un auto o una moto, y tu ciudad.</p>
              </div>
            </article>
            <article class="tarjeta paso">
              <span class="numero" aria-hidden="true">2</span>
              <div>
                <h3>Entrás a Mi transferencia</h3>
                <p>Ahí seguís un asistente de seis pasos. El avance y tus respuestas quedan guardados en tu cuenta.</p>
              </div>
            </article>
            <article class="tarjeta paso">
              <span class="numero" aria-hidden="true">3</span>
              <div>
                <h3>Te ayudamos a preparar la firma digital</h3>
                <p>Se saca con turno presencial. En Santa Rosa, el Ministerio de Conectividad y Modernización de La Pampa (Juan B. Justo 382) la tramita sin costo según su guía oficial. El Colegio de Escribanos de La Pampa (25 de Mayo 434, turno_firma_digital_sr@colegioescribanoslp.org.ar) informa el arancel por correo al pedir el turno.</p>
              </div>
            </article>
            <article class="tarjeta paso">
              <span class="numero" aria-hidden="true">4</span>
              <div>
                <h3>Te acompañamos durante el trámite</h3>
                <p>En cada paso tenés acciones concretas y un cajón de ayuda. Vos entrás a RUNA Ciudadano, validás tu identidad y firmás.</p>
              </div>
            </article>
            <article class="tarjeta paso">
              <span class="numero" aria-hidden="true">5</span>
              <div>
                <h3>Seguimos hasta el título digital</h3>
                <p>El acompañamiento sigue hasta que el título digital queda visible para el comprador.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="seccion seccion-alt">
        <div class="contenedor">
          <h2>El trámite digital, en simple</h2>
          <p>RUNA Ciudadano es la plataforma del Ministerio de Justicia pensada para que, desde el 4 de enero de 2027, particulares puedan transferir autos y motos usados sin prenda de forma digital. El registro presencial sigue existiendo como otra opción. El arancel informado para el trámite digital es el 0,80% del valor del vehículo, según la Resolución 586/2026; en el registro presencial, el 1%.</p>
          <p>Esta explicación es orientativa. Los nombres de pantallas y el orden exacto pueden ajustarse cuando la plataforma esté en funcionamiento. Conviene confirmar siempre lo que muestre el sitio oficial al momento de hacer el trámite.</p>
          <div class="dos-columnas">
            <article class="tarjeta">
              <h3>Lo que hace el vendedor</h3>
              <ul class="lista-limpia">
                <li>Tiene su firma digital vigente.</li>
                <li>Entra a la plataforma con su propia validación de identidad.</li>
                <li>Inicia la transferencia del vehículo que está a su nombre.</li>
                <li>Carga los datos y la documentación que le pida el sistema.</li>
                <li>Revisa la operación y firma con su propia firma digital.</li>
              </ul>
            </article>
            <article class="tarjeta">
              <h3>Lo que hace el comprador</h3>
              <ul class="lista-limpia">
                <li>Tiene su firma digital vigente.</li>
                <li>Entra a la plataforma con su propia validación de identidad.</li>
                <li>Completa su parte, revisa la operación y acepta quedar como titular.</li>
                <li>Firma con su propia firma digital.</li>
                <li>Paga el arancel del trámite y, al finalizar, puede ver el título digital.</li>
              </ul>
            </article>
          </div>
          <div class="nota" style="margin-top:1.2rem">
            <p>Transferencia Clara no inicia el trámite, no carga datos en nombre de las partes y no firma por nadie. Si hace falta, te explicamos la pantalla y el orden, y vos hacés cada acción.</p>
          </div>
        </div>
      </section>
    `,
  });
}

function paginaFirmaDigital(usuario) {
  return layout({
    titulo: "Firma digital en Santa Rosa | Transferencia Clara",
    descripcion:
      "Qué es la firma digital, por qué hace falta para la transferencia digital y cómo acompañamos a particulares de Santa Rosa, La Pampa, a prepararse para el turno presencial.",
    ruta: "/firma-digital",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Firma digital</p>
          <h1>La firma digital es tuya. Te ayudamos a llegar preparado al turno.</h1>
          <p class="bajada">Para transferir un usado de forma digital, cada parte necesita su propia firma digital. Se obtiene con un turno presencial. El costo no es el mismo en todos lados.</p>
        </div>
      </section>

      <section class="seccion">
        <div class="contenedor grilla-2">
          <article class="tarjeta">
            <h2>Qué es</h2>
            <p>La firma digital es una herramienta que te permite firmar de manera electrónica con validez. En este trámite, sirve para que vendedor y comprador firmen cada uno por su cuenta. Nadie puede firmar en tu lugar.</p>
          </article>
          <article class="tarjeta">
            <h2>Cuánto cuesta y cómo se saca</h2>
            <p>No se saca solo por internet: hace falta un turno presencial. En Santa Rosa hay dos lugares a tener en cuenta:</p>
            <ul class="lista-limpia">
              <li>El Ministerio de Conectividad y Modernización de La Pampa, en Juan B. Justo 382, la tramita sin costo según su guía oficial.</li>
              <li>El Colegio de Escribanos de La Pampa, en 25 de Mayo 434, informa el arancel por correo al pedir el turno en turno_firma_digital_sr@colegioescribanoslp.org.ar.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="seccion seccion-alt">
        <div class="contenedor">
          <h2>Cómo ayudamos a prepararte</h2>
          <ul class="lista-limpia">
            <li>Te explicamos para qué vas a usar la firma digital en la transferencia.</li>
            <li>Te orientamos para pedir el turno presencial en Santa Rosa, ya sea en el Ministerio de Conectividad y Modernización o en el Colegio de Escribanos.</li>
            <li>Repasamos juntos qué conviene llevar, según lo que indique el organismo que da el turno.</li>
            <li>Después del turno, te acompañamos desde el portal para que sepas en qué momento del trámite vas a firmar.</li>
          </ul>
          <div class="revisar" style="margin-top:1.2rem">
            <h3>Confirmá los detalles del turno</h3>
            <p>Los requisitos exactos, la documentación a llevar, los horarios y la forma de pedir el turno pueden cambiar. Confirmalos con el organismo donde vayas a tramitarla.</p>
          </div>
          <div class="acciones">
            <a class="boton" href="/registro">Pedir ayuda con la firma digital</a>
          </div>
        </div>
      </section>
    `,
  });
}

function paginaChecklist(usuario) {
  return layout({
    titulo: "Checklist antes de transferir | Transferencia Clara",
    descripcion:
      "Lista orientativa de documentos y deudas para revisar antes de transferir un auto o una moto usada entre particulares en Santa Rosa, La Pampa.",
    ruta: "/checklist",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Checklist orientativa</p>
          <h1>Qué conviene revisar antes de transferir</h1>
          <p class="bajada">Esta lista es una guía práctica para particulares. No reemplaza lo que pida la plataforma oficial ni el asesoramiento de un profesional cuando el caso es especial.</p>
        </div>
      </section>

      <section class="seccion">
        <div class="contenedor grilla-2">
          <article class="tarjeta">
            <h2>Documentos para tener a mano</h2>
            <ul class="checklist">
              <li><input type="checkbox" id="doc-dni"><label for="doc-dni">DNI de quien vende y de quien compra, vigente y en buen estado.</label></li>
              <li><input type="checkbox" id="doc-firma"><label for="doc-firma">Firma digital de cada parte, ya obtenida.</label></li>
              <li><input type="checkbox" id="doc-titulo"><label for="doc-titulo">Título y datos del vehículo.</label></li>
              <li><input type="checkbox" id="doc-cedula"><label for="doc-cedula">Cédula o constancias del vehículo, si las tenés.</label></li>
              <li><input type="checkbox" id="doc-contacto"><label for="doc-contacto">Un correo y un celular a los que puedas acceder durante el trámite.</label></li>
              <li><input type="checkbox" id="doc-extra"><label for="doc-extra">Cualquier papel extra que te pida el sistema o que hayan acordado las partes.</label></li>
            </ul>
          </article>
          <article class="tarjeta">
            <h2>Deudas y situaciones para revisar</h2>
            <ul class="checklist">
              <li><input type="checkbox" id="deu-patente"><label for="deu-patente">Libre deuda de patentes o impuestos del vehículo.</label></li>
              <li><input type="checkbox" id="deu-multas"><label for="deu-multas">Infracciones o multas pendientes.</label></li>
              <li><input type="checkbox" id="deu-prenda"><label for="deu-prenda">Que el vehículo no tenga prenda. Esta modalidad digital entre particulares está pensada para usados sin prenda.</label></li>
              <li><input type="checkbox" id="deu-sellos"><label for="deu-sellos">Si corresponde algún impuesto local, como sellos, según la operación.</label></li>
              <li><input type="checkbox" id="deu-verificacion"><label for="deu-verificacion">Verificación policial, si corresponde o si alguna de las partes la pide.</label></li>
              <li><input type="checkbox" id="deu-acuerdo"><label for="deu-acuerdo">Datos de comprador y vendedor, y acuerdo sobre el precio y quién paga cada gasto.</label></li>
            </ul>
          </article>
        </div>
      </section>

      <section class="seccion seccion-alt">
        <div class="contenedor">
          <div class="revisar">
            <h2>Importante</h2>
            <p>Los requisitos pueden variar según el vehículo y la situación de cada persona. Antes de avanzar, conviene confirmar en la plataforma oficial. Transferencia Clara puede ayudarte a ordenar esta revisión desde el portal; no certifica deudas ni emite informes oficiales.</p>
          </div>
          <div class="acciones">
            <a class="boton" href="/registro">Quiero revisar mi caso</a>
          </div>
        </div>
      </section>
    `,
  });
}

function paginaFaq(usuario) {
  return layout({
    titulo: "Preguntas frecuentes | Transferencia Clara",
    descripcion:
      "Respuestas claras sobre el acompañamiento de Transferencia Clara y la transferencia digital de usados entre particulares en Santa Rosa, La Pampa.",
    ruta: "/preguntas-frecuentes",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Preguntas frecuentes</p>
          <h1>Dudas habituales, respondidas sin vueltas</h1>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor faq">
          <details>
            <summary>¿Transferencia Clara es un sitio oficial?</summary>
            <p>No. Es un servicio privado de acompañamiento y guía. No pertenece a RUNA, al Ministerio de Justicia ni a ningún organismo público.</p>
          </details>
          <details>
            <summary>¿Ustedes hacen el trámite por mí?</summary>
            <p>No. Te guiamos y te acompañamos. Cada parte entra con su propia validación de identidad y firma con su propia firma digital.</p>
          </details>
          <details>
            <summary>¿A quién está dirigido este servicio?</summary>
            <p>A particulares que venden o compran un auto o una moto usada sin prenda. Por ahora, la transferencia digital de usados está pensada para operaciones entre particulares, no para agencias ni concesionarios.</p>
          </details>
          <details>
            <summary>¿Cuándo empieza el trámite digital?</summary>
            <p>RUNA Ciudadano arranca el 4 de enero de 2027. Hasta entonces, y también después, el registro presencial sigue siendo una opción.</p>
          </details>
          <details>
            <summary>¿Cuánto cuesta el trámite digital?</summary>
            <p>El arancel informado para la transferencia digital es el 0,80% del valor del vehículo, según la Resolución 586/2026. En el registro presencial, el 1%. Ese costo es del trámite oficial, no del acompañamiento.</p>
          </details>
          <details>
            <summary>¿Cuánto sale el acompañamiento?</summary>
            <p><span class="placeholder">Precio a definir</span></p>
          </details>
          <details>
            <summary>¿La firma digital se puede sacar online?</summary>
            <p>Se obtiene con turno presencial. En Santa Rosa, el Ministerio de Conectividad y Modernización de La Pampa (Juan B. Justo 382) la tramita sin costo según su guía oficial. El Colegio de Escribanos de La Pampa (25 de Mayo 434, turno_firma_digital_sr@colegioescribanoslp.org.ar) informa el arancel por correo al pedir el turno. Te ayudamos a prepararte.</p>
          </details>
          <details>
            <summary>¿Qué pasa si el vehículo tiene prenda?</summary>
            <p>Esta modalidad de RUNA Ciudadano entre particulares está pensada para usados sin prenda. Si hay prenda, hay que confirmar la situación en la plataforma oficial antes de avanzar.</p>
          </details>
          <details>
            <summary>¿Cómo es el acompañamiento?</summary>
            <p>Creás una cuenta y entrás a Mi transferencia. Ahí seguís el asistente paso a paso y, si te trabás, dejás una consulta desde la ayuda del paso. No hace falta otro canal para seguir el acompañamiento.</p>
          </details>
          <details>
            <summary>¿Atienden agencias o concesionarios?</summary>
            <p>No. Este servicio está pensado para particulares. No ofrecemos el acompañamiento a agencias como si esa modalidad ya estuviera habilitada para ellas.</p>
          </details>
        </div>
      </section>
    `,
  });
}

function paginaContacto(usuario) {
  return layout({
    titulo: "Contacto | Transferencia Clara",
    descripcion:
      "Cómo empezar el acompañamiento de Transferencia Clara en Santa Rosa, La Pampa, desde el portal web.",
    ruta: "/contacto",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Contacto</p>
          <h1>El acompañamiento se hace en el portal</h1>
          <p class="bajada">Creá tu cuenta y entrá a Mi transferencia. Ahí seguís el asistente de seis pasos y podés dejar una consulta si te trabás. El acompañamiento se hace en el portal y no envía correos ni mensajes por fuera del sitio.</p>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor grilla-2">
          <article class="tarjeta">
            <h2>Empezar</h2>
            <p>El registro pide nombre, correo, contraseña, si sos vendedor o comprador, si el vehículo es auto o moto, y la ciudad.</p>
            <div class="acciones">
              <a class="boton" href="/registro">Crear cuenta</a>
              <a class="boton boton-secundario" href="/ingresar">Ya tengo cuenta</a>
            </div>
          </article>
          <aside class="tarjeta">
            <h2>Datos de contacto</h2>
            <p>Estos campos están pendientes de completar. No uses estos textos como datos reales.</p>
            <p class="placeholder">Teléfono: [COMPLETAR]</p>
            <p class="placeholder">Correo: [COMPLETAR]</p>
            <p class="placeholder">Dirección o zona de atención: [COMPLETAR]</p>
            <p class="placeholder">Precio a definir</p>
          </aside>
        </div>
      </section>
    `,
  });
}

function paginaAvisoLegal(usuario) {
  return layout({
    titulo: "Aviso legal | Transferencia Clara",
    descripcion:
      "Aviso legal de Transferencia Clara: servicio privado e independiente de acompañamiento en Santa Rosa, La Pampa.",
    ruta: "/aviso-legal",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Aviso legal</p>
          <h1>Servicio privado, independiente y de acompañamiento</h1>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor">
          <article class="tarjeta">
            <h2>Quiénes somos</h2>
            <p>Transferencia Clara es un servicio privado de acompañamiento y guía para particulares de Santa Rosa, La Pampa, que venden o compran un auto o una moto usada. No es un sitio oficial de RUNA, del Ministerio de Justicia, de la Dirección Nacional de los Registros Nacionales de la Propiedad del Automotor ni de ningún otro organismo público. No usamos escudos, logos ni identidad visual oficial.</p>
          </article>
          <article class="tarjeta" style="margin-top:1rem">
            <h2>Qué hacemos y qué no hacemos</h2>
            <p>Ofrecemos guía, checklist, ayuda para prepararse para la firma digital, acompañamiento desde el portal web y seguimiento hasta que aparece el título digital. No hacemos el trámite en nombre del cliente. Cada parte entra con su propia validación de identidad y firma con su propia firma digital.</p>
          </article>
          <article class="tarjeta" style="margin-top:1rem">
            <h2>Alcance</h2>
            <p>RUNA Ciudadano, para autos y motos usados sin prenda entre particulares, arranca el 4 de enero de 2027. Este servicio no se ofrece a agencias ni concesionarios como si esa modalidad ya estuviera habilitada para ellos.</p>
          </article>
          <article class="tarjeta" style="margin-top:1rem">
            <h2>Información y responsabilidad</h2>
            <p>Los textos de este sitio son orientativos y pueden actualizarse cuando haya más información confirmada. La plataforma oficial, los aranceles y los requisitos del trámite los define el organismo correspondiente. Transferencia Clara no garantiza el resultado de una transferencia ni reemplaza el asesoramiento profesional cuando el caso lo requiere.</p>
          </article>
          <article class="tarjeta" style="margin-top:1rem">
            <h2>Matrícula y cobro</h2>
            <p>Este sitio no afirma que el servicio esté habilitado por una matrícula. Todavía no está confirmado si hace falta una habilitación específica para cobrar este acompañamiento. Ese punto queda pendiente de revisión.</p>
          </article>
          <article class="tarjeta" style="margin-top:1rem">
            <h2>Datos de las cuentas</h2>
            <p>Las cuentas, el avance del asistente y las consultas se guardan para poder continuar el acompañamiento. En local, sin base externa, quedan en el equipo. En producción se usa la base configurada. El precio del servicio figura como pendiente de completar.</p>
          </article>
        </div>
      </section>
    `,
  });
}

function formularioCuenta({ modo, valores = {}, errores = [] }) {
  const registro = modo === "registro";
  const listaErrores = errores.length
    ? `<div class="errores" role="alert"><strong>Revisá estos datos:</strong><ul>${errores
        .map((error) => `<li>${escapar(error)}</li>`)
        .join("")}</ul></div>`
    : "";

  return `
    ${listaErrores}
    <form class="formulario" method="post" action="${registro ? "/registro" : "/ingresar"}" novalidate>
      ${
        registro
          ? `<div class="campo">
              <label for="nombre">Nombre</label>
              <input id="nombre" name="nombre" type="text" autocomplete="name" maxlength="80" required value="${escapar(valores.nombre || "")}">
            </div>`
          : ""
      }
      <div class="campo">
        <label for="correo">Correo</label>
        <input id="correo" name="correo" type="email" autocomplete="username" maxlength="120" required value="${escapar(valores.correo || "")}">
      </div>
      <div class="campo">
        <label for="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" autocomplete="${registro ? "new-password" : "current-password"}" minlength="8" required>
      </div>
      ${
        registro
          ? `<fieldset class="campo">
              <legend>¿Sos vendedor o comprador?</legend>
              <div class="opciones">
                <label class="opcion"><input type="radio" name="rol" value="vendedor"${valores.rol === "vendedor" ? " checked" : ""} required> Vendedor</label>
                <label class="opcion"><input type="radio" name="rol" value="comprador"${valores.rol === "comprador" ? " checked" : ""}> Comprador</label>
              </div>
            </fieldset>
            <fieldset class="campo">
              <legend>Tipo de vehículo</legend>
              <div class="opciones">
                <label class="opcion"><input type="radio" name="vehiculo" value="auto"${valores.vehiculo === "auto" ? " checked" : ""} required> Auto</label>
                <label class="opcion"><input type="radio" name="vehiculo" value="moto"${valores.vehiculo === "moto" ? " checked" : ""}> Moto</label>
              </div>
            </fieldset>
            <div class="campo">
              <label for="ciudad">Ciudad</label>
              <input id="ciudad" name="ciudad" type="text" maxlength="80" required value="${escapar(valores.ciudad || "Santa Rosa, La Pampa")}">
            </div>`
          : ""
      }
      <button class="boton" type="submit">${registro ? "Crear cuenta" : "Ingresar"}</button>
    </form>
  `;
}

function paginaRegistro(usuario, extras = {}) {
  return layout({
    titulo: "Crear cuenta | Transferencia Clara",
    descripcion: "Registro para el portal de acompañamiento de Transferencia Clara en Santa Rosa, La Pampa.",
    ruta: "/registro",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Portal</p>
          <h1>Creá tu cuenta</h1>
          <p class="bajada">Con la cuenta entrás a Mi transferencia, donde seguís el asistente de seis pasos del acompañamiento.</p>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor">
          ${formularioCuenta({ modo: "registro", ...extras })}
          <p>¿Ya tenés cuenta? <a href="/ingresar">Ingresá</a>.</p>
        </div>
      </section>
    `,
  });
}

function paginaIngresar(usuario, extras = {}) {
  const demo = extras.demo ?? modoDemo();
  const bloqueDemo = demo
    ? `<aside class="tarjeta">
            <h2>Probar con la cuenta demo</h2>
            <p>Estas credenciales son solo para modo demo o local. No uses esta cuenta en producción.</p>
            <p><strong>Correo:</strong> demo@transferenciaclara.com.ar<br><strong>Contraseña:</strong> demo1234</p>
            <form method="post" action="/ingresar">
              <input type="hidden" name="correo" value="demo@transferenciaclara.com.ar">
              <input type="hidden" name="clave" value="demo1234">
              <button class="boton" type="submit">Entrar con la cuenta demo</button>
            </form>
          </aside>`
    : `<aside class="tarjeta">
            <h2>Portal de acompañamiento</h2>
            <p>Entrá con el correo y la contraseña de tu cuenta. Si todavía no te registraste, creá una cuenta para empezar.</p>
          </aside>`;

  return layout({
    titulo: "Ingresar | Transferencia Clara",
    descripcion: "Ingreso al portal de acompañamiento de Transferencia Clara.",
    ruta: "/ingresar",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Portal</p>
          <h1>Ingresá a tu cuenta</h1>
          <p class="bajada">Si ya te registraste, entrá con tu correo y tu contraseña.</p>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor grilla-2">
          <div>
            ${formularioCuenta({ modo: "ingresar", ...extras })}
            <p>¿Todavía no tenés cuenta? <a href="/registro">Creala</a>.</p>
          </div>
          ${bloqueDemo}
        </div>
      </section>
    `,
  });
}

function paginaSala(usuario) {
  const hechos = usuario.pasos.filter(Boolean).length;
  const paso = (usuario.pasoActual || 0) + 1;

  return layout({
    titulo: "Mi transferencia | Transferencia Clara",
    descripcion: "Asistente paso a paso de Transferencia Clara para seguir tu transferencia.",
    ruta: "/mi-transferencia",
    usuario,
    interno: true,
    scripts: '<script src="/js/portal.js"></script>',
    contenido: `
      <section class="hero hero-sala">
        <div class="contenedor">
          <p class="kicker">Portal</p>
          <h1>Mi transferencia</h1>
          <p class="bajada">Hola, ${escapar(usuario.nombre)}. Sos ${escapar(usuario.rol)} de un ${escapar(usuario.vehiculo)} en ${escapar(usuario.ciudad)}. Avanzá un paso por vez. Si te trabás, abrí la ayuda de ese paso.</p>
        </div>
      </section>
      <section class="seccion">
        <div class="contenedor wizard" id="wizard" data-rol="${escapar(usuario.rol)}" data-vehiculo="${escapar(usuario.vehiculo)}">
          <div class="wizard-progreso">
            <p id="progreso-texto">Paso ${paso} de 6</p>
            <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${hechos}" aria-labelledby="progreso-texto">
              <span id="progreso-barra" style="width:${(hechos / 6) * 100}%"></span>
            </div>
            <div class="pills" id="pills" role="tablist" aria-label="Pasos de la transferencia"></div>
          </div>
          <article class="tarjeta wizard-tarjeta" id="paso-tarjeta" aria-live="polite">
            <p>Cargando tu avance…</p>
          </article>
          <div class="wizard-nav">
            <button class="boton boton-secundario" type="button" id="paso-atras">Volver</button>
            <button class="boton" type="button" id="ayuda-abrir" aria-expanded="false" aria-controls="ayuda-cajon">¿Te trabaste? Ayuda y consultas</button>
          </div>
        </div>
      </section>
      <div class="ayuda-fondo" id="ayuda-fondo" hidden></div>
      <aside class="ayuda-cajon" id="ayuda-cajon" hidden aria-labelledby="ayuda-titulo">
        <div class="ayuda-cabeza">
          <h2 id="ayuda-titulo">Ayuda en este paso</h2>
          <button class="boton boton-secundario" type="button" id="ayuda-cerrar">Cerrar</button>
        </div>
        <p class="aviso-chat">Nunca compartas contraseñas, claves de Mi Argentina/RUNA ni datos bancarios.</p>
        <p class="nota-ia">El asistente con IA en vivo se activará en la próxima etapa. Mientras tanto, las respuestas de este paso están en las preguntas de abajo, y tu consulta queda guardada para que el operador la vea y responda.</p>
        <div id="faq-paso" class="faq-paso"></div>
        <h3>Dejar consulta o adjuntar captura</h3>
        <div class="mensajes" id="mensajes" aria-live="polite"></div>
        <form id="form-chat" class="form-chat">
          <label class="sr-only" for="mensaje">Consulta</label>
          <textarea id="mensaje" name="mensaje" maxlength="2000" placeholder="Escribí tu consulta. Enter envía, Shift+Enter hace un salto de línea."></textarea>
          <div class="acciones-chat">
            <label class="boton boton-secundario adjunto">
              Adjuntar captura
              <input id="captura" name="captura" type="file" accept="image/png,image/jpeg,image/webp">
            </label>
            <button class="boton" type="submit">Enviar</button>
          </div>
          <p class="ayuda" id="estado-chat">Podés adjuntar una captura PNG, JPG o WEBP de hasta 2 MB.</p>
        </form>
      </aside>
    `,
  });
}

function paginaPanelIngreso(errores = []) {
  const demo = modoDemo();
  return layout({
    titulo: "Panel | Transferencia Clara",
    descripcion: "Ingreso al panel de seguimiento de Transferencia Clara.",
    ruta: "/panel",
    interno: true,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">${demo ? "Modo demo o local" : "Operador"}</p>
          <h1>Panel de seguimiento</h1>
          <p class="bajada">Entrá con la cuenta de operador para ver usuarios, avance y chats.</p>
          ${
            errores.length
              ? `<div class="errores" role="alert"><ul>${errores.map((error) => `<li>${escapar(error)}</li>`).join("")}</ul></div>`
              : ""
          }
          <form class="formulario" method="post" action="/panel/ingresar">
            <div class="campo">
              <label for="correo">Correo</label>
              <input id="correo" name="correo" type="email" required>
            </div>
            <div class="campo">
              <label for="clave">Contraseña</label>
              <input id="clave" name="clave" type="password" required>
            </div>
            <button class="boton" type="submit">Entrar al panel</button>
          </form>
          ${
            demo
              ? `<div class="nota" style="margin-top:1rem">
            <p>Cuenta demo de operador, solo para modo demo o local: operador@transferenciaclara.com.ar / operador1234</p>
          </div>`
              : `<div class="nota" style="margin-top:1rem">
            <p>El acceso de operador se configura con las variables de entorno del servidor. Las cuentas demo no están habilitadas.</p>
          </div>`
          }
        </div>
      </section>
    `,
  });
}

function paginaPanel(operador, clientes) {
  const filas = clientes
    .map((item) => {
      const hechos = (item.pasos || []).filter(Boolean).length;
      return `<tr>
        <td>${escapar(item.nombre)}</td>
        <td>${escapar(item.correo)}</td>
        <td>${escapar(item.rol)}</td>
        <td>${escapar(item.vehiculo)}</td>
        <td>${escapar(item.ciudad)}</td>
        <td>Paso ${(item.pasoActual || 0) + 1} de 6 · ${hechos} listos</td>
        <td><a href="/panel?usuario=${encodeURIComponent(item.id)}">Ver consultas</a></td>
      </tr>`;
    })
    .join("");

  return layout({
    titulo: "Panel | Transferencia Clara",
    descripcion: "Panel de usuarios, checklist y chats.",
    ruta: "/panel",
    usuario: operador,
    interno: true,
    scripts: '<script src="/js/panel.js"></script>',
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <p class="kicker">Operador</p>
          <h1>Panel de seguimiento</h1>
          <p class="bajada">Usuarios registrados, avance en los 6 pasos y consultas. Las respuestas del operador aparecen en la ayuda del cliente.</p>
          ${
            clientes.length
              ? `<div class="tabla-wrap"><table>
                  <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Vehículo</th><th>Ciudad</th><th>Avance</th><th>Chat</th></tr></thead>
                  <tbody>${filas}</tbody>
                </table></div>`
              : `<p class="vacio">Todavía no hay usuarios registrados.</p>`
          }
          <article class="tarjeta chat" style="margin-top:1.2rem" id="panel-chat" hidden>
            <h2 id="panel-titulo">Consultas</h2>
            <div class="mensajes" id="mensajes" aria-live="polite"></div>
            <form id="form-operador" class="form-chat">
              <label class="sr-only" for="mensaje">Respuesta</label>
              <textarea id="mensaje" name="mensaje" maxlength="2000" placeholder="Escribí la respuesta del operador"></textarea>
              <button class="boton" type="submit">Responder</button>
            </form>
          </article>
        </div>
      </section>
    `,
  });
}

function paginaNoEncontrada(usuario) {
  return layout({
    titulo: "Página no encontrada | Transferencia Clara",
    descripcion: "La página pedida no existe en el sitio de Transferencia Clara.",
    ruta: "",
    usuario,
    contenido: `
      <section class="hero">
        <div class="contenedor">
          <h1>No encontramos esa página</h1>
          <p class="bajada">Podés volver al inicio o crear tu cuenta para entrar al portal.</p>
          <div class="acciones">
            <a class="boton" href="/">Ir al inicio</a>
            <a class="boton boton-secundario" href="/registro">Crear cuenta</a>
          </div>
        </div>
      </section>
    `,
  });
}

async function validarRegistro(cuerpo) {
  const valores = {
    nombre: texto(cuerpo.nombre),
    correo: texto(cuerpo.correo).toLowerCase(),
    clave: String(cuerpo.clave || ""),
    rol: texto(cuerpo.rol),
    vehiculo: texto(cuerpo.vehiculo),
    ciudad: texto(cuerpo.ciudad) || "Santa Rosa, La Pampa",
  };
  const errores = [];
  if (valores.nombre.length < 2) errores.push("Escribí tu nombre.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores.correo)) errores.push("Escribí un correo válido.");
  if (valores.clave.length < 8) errores.push("La contraseña tiene que tener al menos 8 caracteres.");
  if (!["vendedor", "comprador"].includes(valores.rol)) errores.push("Indicá si sos vendedor o comprador.");
  if (!["auto", "moto"].includes(valores.vehiculo)) errores.push("Indicá si el vehículo es un auto o una moto.");
  if (valores.ciudad.length < 2) errores.push("Escribí tu ciudad.");
  if (await auth.buscarPorCorreo(valores.correo)) errores.push("Ese correo ya tiene una cuenta.");
  return { valores, errores };
}

function tipoImagen(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buffer.length >= 12 &&
    buffer.slice(0, 4).toString("ascii") === "RIFF" &&
    buffer.slice(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

async function agregarMensaje(usuarioId, mensaje) {
  return datos.agregarMensaje(usuarioId, mensaje);
}

function exigirCliente(req, res, next) {
  Promise.resolve(auth.usuarioDePedido(req))
    .then((usuario) => {
      if (!usuario || usuario.tipo === "operador") {
        if (req.path.startsWith("/api/")) {
          res.status(401).json({ error: "Tenés que ingresar." });
          return;
        }
        res.redirect("/ingresar");
        return;
      }
      req.usuario = usuario;
      next();
    })
    .catch(next);
}

function exigirOperador(req, res, next) {
  Promise.resolve(auth.usuarioDePedido(req))
    .then((usuario) => {
      if (!usuario || usuario.tipo !== "operador") {
        if (req.path.startsWith("/api/")) {
          res.status(401).json({ error: "Tenés que ingresar como operador." });
          return;
        }
        res.status(200).send(paginaPanelIngreso());
        return;
      }
      req.usuario = usuario;
      next();
    })
    .catch(next);
}

async function usuarioActual(req) {
  return auth.usuarioDePedido(req);
}

app.get("/", asyncHandler(async (req, res) => res.send(paginaInicio(await usuarioActual(req)))));
app.get("/como-funciona", asyncHandler(async (req, res) => res.send(paginaComoFunciona(await usuarioActual(req)))));
app.get("/firma-digital", asyncHandler(async (req, res) => res.send(paginaFirmaDigital(await usuarioActual(req)))));
app.get("/checklist", asyncHandler(async (req, res) => res.send(paginaChecklist(await usuarioActual(req)))));
app.get("/preguntas-frecuentes", asyncHandler(async (req, res) => res.send(paginaFaq(await usuarioActual(req)))));
app.get("/contacto", asyncHandler(async (req, res) => res.send(paginaContacto(await usuarioActual(req)))));
app.get("/aviso-legal", asyncHandler(async (req, res) => res.send(paginaAvisoLegal(await usuarioActual(req)))));

app.get(
  "/registro",
  asyncHandler(async (req, res) => {
    const usuario = await usuarioActual(req);
    if (usuario && usuario.tipo !== "operador") return res.redirect("/mi-transferencia");
    res.send(paginaRegistro(usuario));
  })
);

app.post(
  "/registro",
  asyncHandler(async (req, res) => {
    const { valores, errores } = await validarRegistro(req.body || {});
    if (errores.length) {
      res.status(400).send(paginaRegistro(null, { valores, errores }));
      return;
    }
    const usuario = await auth.crearUsuario(valores);
    auth.ponerSesion(res, usuario.id);
    res.redirect(303, "/mi-transferencia");
  })
);

app.get(
  "/ingresar",
  asyncHandler(async (req, res) => {
    const usuario = await usuarioActual(req);
    if (usuario && usuario.tipo !== "operador") return res.redirect("/mi-transferencia");
    res.send(paginaIngresar(usuario));
  })
);

app.post(
  "/ingresar",
  asyncHandler(async (req, res) => {
    const correo = texto(req.body.correo).toLowerCase();
    const clave = String(req.body.clave || "");
    const usuario = await auth.buscarPorCorreo(correo);
    if (!usuario || usuario.tipo === "operador" || !auth.claveValida(clave, usuario.salt, usuario.hash)) {
      res.status(400).send(paginaIngresar(null, { valores: { correo }, errores: ["Correo o contraseña incorrectos."] }));
      return;
    }
    if (!modoDemo() && usuario.correo === "demo@transferenciaclara.com.ar") {
      res.status(400).send(paginaIngresar(null, { valores: { correo }, errores: ["Correo o contraseña incorrectos."] }));
      return;
    }
    auth.ponerSesion(res, usuario.id);
    res.redirect(303, "/mi-transferencia");
  })
);

app.post("/salir", (req, res) => {
  auth.cerrarSesion(res);
  res.redirect(303, "/");
});

app.get("/mi-transferencia", exigirCliente, (req, res) => {
  res.send(paginaSala(auth.publico(req.usuario)));
});

app.get("/api/yo", exigirCliente, (req, res) => {
  res.json({ usuario: auth.publico(req.usuario) });
});

app.post(
  "/api/avance",
  exigirCliente,
  asyncHandler(async (req, res) => {
    const usuario = await auth.buscarPorId(req.usuario.id);
    if (!usuario) {
      res.status(404).json({ error: "No encontramos tu cuenta." });
      return;
    }
    aplicarAvance(usuario, req.body || {});
    await auth.guardarUsuario(usuario);
    res.json({ usuario: auth.publico(usuario) });
  })
);

app.post(
  "/api/pasos",
  exigirCliente,
  asyncHandler(async (req, res) => {
    const indice = Number(req.body.indice);
    if (!Number.isInteger(indice) || indice < 0 || indice > 5) {
      res.status(400).json({ error: "Paso inválido." });
      return;
    }
    const usuario = await auth.buscarPorId(req.usuario.id);
    if (!usuario) {
      res.status(404).json({ error: "No encontramos tu cuenta." });
      return;
    }
    if (!Array.isArray(usuario.pasos)) usuario.pasos = auth.PASOS_VACIOS.slice();
    usuario.pasos[indice] = Boolean(req.body.hecho);
    await auth.guardarUsuario(usuario);
    res.json({ usuario: auth.publico(usuario) });
  })
);

app.get(
  "/api/conversacion",
  exigirCliente,
  asyncHandler(async (req, res) => {
    res.json({ mensajes: await datos.listarMensajes(req.usuario.id) });
  })
);

app.post(
  "/api/conversacion",
  exigirCliente,
  subir.single("captura"),
  asyncHandler(async (req, res) => {
    try {
      const consulta = textoLibre(req.body.mensaje);
      let adjunto = null;
      if (req.file) {
        const tipo = tipoImagen(req.file.buffer);
        if (!tipo) {
          res.status(400).json({ error: "La captura tiene que ser PNG, JPG o WEBP." });
          return;
        }
        const nombre = `${crypto.randomUUID()}.${tipo.ext}`;
        adjunto = await datos.guardarCaptura({ nombre, buffer: req.file.buffer, mime: tipo.mime });
      }
      if (!consulta && !adjunto) {
        res.status(400).json({ error: "Escribí un mensaje o adjuntá una captura." });
        return;
      }

      const ahora = new Date().toISOString();
      await agregarMensaje(req.usuario.id, {
        id: crypto.randomUUID(),
        autor: "cliente",
        texto: consulta || "Adjunté una captura.",
        adjunto,
        fecha: ahora,
      });

      const usuario = await auth.buscarPorId(req.usuario.id);
      const respuesta = await responderConsulta(consulta || "Adjunté una captura del paso en el que estoy.", usuario);
      let mensajes = await datos.listarMensajes(req.usuario.id);
      if (respuesta) {
        mensajes = await agregarMensaje(req.usuario.id, {
          id: crypto.randomUUID(),
          autor: "asistente",
          texto: respuesta,
          adjunto: null,
          fecha: new Date().toISOString(),
        });
      }
      res.json({ mensajes });
    } catch (error) {
      const mensaje =
        error && error.code === "LIMIT_FILE_SIZE" ? "La captura no puede superar 2 MB." : "No se pudo enviar el mensaje.";
      res.status(400).json({ error: mensaje });
    }
  })
);

app.get(
  "/uploads/:nombre",
  asyncHandler(async (req, res) => {
    const nombre = String(req.params.nombre || "");
    if (!nombreCapturaValido(nombre)) {
      res.status(404).end();
      return;
    }
    const usuario = await usuarioActual(req);
    if (!usuario) {
      res.status(401).end();
      return;
    }
    const adjunto = await datos.buscarAdjunto(nombre);
    if (!adjunto) {
      res.status(404).end();
      return;
    }
    if (usuario.tipo !== "operador" && usuario.id !== adjunto.usuarioId) {
      res.status(403).end();
      return;
    }
    const buffer = await datos.leerCaptura(nombre);
    if (!buffer) {
      res.status(404).end();
      return;
    }
    res.setHeader("Content-Type", tipoDesdeNombre(nombre));
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(buffer);
  })
);

app.get(
  "/panel",
  asyncHandler(async (req, res) => {
    const usuario = await usuarioActual(req);
    if (!usuario || usuario.tipo !== "operador") {
      res.send(paginaPanelIngreso());
      return;
    }
    const clientes = (await auth.listarUsuarios()).filter((item) => item.tipo !== "operador");
    res.send(paginaPanel(auth.publico(usuario), clientes));
  })
);

app.post(
  "/panel/ingresar",
  asyncHandler(async (req, res) => {
    const correo = texto(req.body.correo).toLowerCase();
    const clave = String(req.body.clave || "");
    const usuario = await auth.buscarPorCorreo(correo);
    if (!usuario || usuario.tipo !== "operador" || !auth.claveValida(clave, usuario.salt, usuario.hash)) {
      res.status(400).send(paginaPanelIngreso(["Correo o contraseña incorrectos."]));
      return;
    }
    if (!modoDemo() && usuario.correo === "operador@transferenciaclara.com.ar") {
      res.status(400).send(paginaPanelIngreso(["Correo o contraseña incorrectos."]));
      return;
    }
    auth.ponerSesion(res, usuario.id);
    res.redirect(303, "/panel");
  })
);

app.get(
  "/api/panel/conversacion",
  exigirOperador,
  asyncHandler(async (req, res) => {
    const id = String(req.query.usuario || "");
    const cliente = await auth.buscarPorId(id);
    if (!cliente || cliente.tipo === "operador") {
      res.status(404).json({ error: "No encontramos ese usuario." });
      return;
    }
    res.json({ usuario: auth.publico(cliente), mensajes: await datos.listarMensajes(id) });
  })
);

app.post(
  "/api/panel/conversacion",
  exigirOperador,
  asyncHandler(async (req, res) => {
    const id = String(req.body.usuario || "");
    const mensaje = textoLibre(req.body.mensaje);
    const cliente = await auth.buscarPorId(id);
    if (!cliente || cliente.tipo === "operador") {
      res.status(404).json({ error: "No encontramos ese usuario." });
      return;
    }
    if (!mensaje) {
      res.status(400).json({ error: "Escribí una respuesta." });
      return;
    }
    const mensajes = await agregarMensaje(id, {
      id: crypto.randomUUID(),
      autor: "operador",
      texto: mensaje,
      adjunto: null,
      fecha: new Date().toISOString(),
    });
    res.json({ mensajes });
  })
);

app.get("/interno", (req, res) => res.redirect("/panel"));

app.get("/salud", (req, res) => {
  res.json({ ok: true, demo: modoDemo() });
});

app.use((error, req, res, next) => {
  if (error && error.code === "LIMIT_FILE_SIZE") {
    res.status(400).json({ error: "La captura no puede superar 2 MB." });
    return;
  }
  if (enProduccion() && error && /SESSION_SECRET/.test(String(error.message || ""))) {
    res.status(500).send("Falta configurar SESSION_SECRET.");
    return;
  }
  next(error);
});

app.use(
  asyncHandler(async (req, res) => {
    res.status(404).send(paginaNoEncontrada(await usuarioActual(req)));
  })
);

async function preparar() {
  if (!preparacion) {
    preparacion = (async () => {
      asegurarUploads();
      await auth.asegurarCuentasDemo();
      await auth.asegurarOperadorEntorno();
    })().catch((error) => {
      preparacion = null;
      throw error;
    });
  }
  return preparacion;
}

if (require.main === module) {
  preparar()
    .then(() => {
      app.listen(PUERTO, HOST, () => {
        console.log(`Transferencia Clara está en http://${HOST}:${PUERTO}`);
        if (modoDemo()) console.log("Modo demo o local: las cuentas de prueba están habilitadas.");
      });
    })
    .catch((error) => {
      console.error(error.message || error);
      process.exit(1);
    });
}

module.exports = { app, preparar };
