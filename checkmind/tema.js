/* Modo dia/noche del portafolio. Comparte la clave "rompecocos.modo" con la web de
   Rompecocos (rompecocos/web/tema.js). Va en el <head>, sin defer, para no destellar. */
(function () {
  var CLAVE = "rompecocos.modo";
  var raiz = document.documentElement;
  var oscuro = matchMedia("(prefers-color-scheme: dark)");
  var boton = null;

  function leer() { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } }
  function esDeNoche() { return raiz.dataset.modo ? raiz.dataset.modo === "noche" : oscuro.matches; }

  function rotular() {
    if (!boton) return;
    var destino = esDeNoche() ? "dia" : "noche";
    boton.dataset.destino = destino;
    boton.title = boton.getAttribute("data-" + destino);
    boton.setAttribute("aria-label", boton.title);
  }

  /* sin eleccion guardada no hay data-modo y manda el tema del sistema */
  function aplicar() {
    var modo = leer();
    if (modo === "dia" || modo === "noche") raiz.dataset.modo = modo;
    rotular();
  }

  aplicar();
  oscuro.addEventListener("change", rotular);
  /* cambios hechos en otra pestaña o en Rompecocos antes de volver atras */
  addEventListener("storage", aplicar);
  addEventListener("pageshow", function (e) { if (e.persisted) aplicar(); });

  document.addEventListener("DOMContentLoaded", function () {
    boton = document.getElementById("cambio-modo");
    if (!boton) return;
    rotular();
    boton.hidden = false;
    boton.addEventListener("click", function () {
      raiz.dataset.modo = esDeNoche() ? "dia" : "noche";
      try { localStorage.setItem(CLAVE, raiz.dataset.modo); } catch (e) { /* sin guardado */ }
      rotular();
    });
  });
})();
