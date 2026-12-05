// Modo día/noche. Se carga en <head> para fijar el modo antes de pintar.
(function () {
  var raiz = document.documentElement;
  function leer(clave) { try { return localStorage.getItem(clave); } catch (e) { return null; } }
  function anotar(clave, valor) { try { localStorage.setItem(clave, valor); } catch (e) { /* sin guardado */ } }

  var oscuro = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  raiz.dataset.modo = leer("rompecocos.modo") || (oscuro ? "noche" : "dia");
  raiz.classList.add("con-js");

  var base = document.currentScript.src.replace(/tema\.js.*$/, "");
  var Sitio = window.Sitio = {
    base: base,
    leer: leer,
    anotar: anotar,
    esDeDia: function () { return raiz.dataset.modo === "dia"; }
  };

  function marcar() {
    document.querySelectorAll(".boton-dia").forEach(function (b) {
      b.setAttribute("aria-pressed", String(!Sitio.esDeDia()));
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".boton-dia").forEach(function (b) {
      b.addEventListener("click", function () {
        raiz.dataset.modo = Sitio.esDeDia() ? "noche" : "dia";
        anotar("rompecocos.modo", raiz.dataset.modo);
        marcar();
        document.dispatchEvent(new CustomEvent("cambio-modo"));
      });
    });
    marcar();
  });
})();
