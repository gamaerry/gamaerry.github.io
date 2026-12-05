// La página principal: el 3x3 jugable, las soluciones animadas y el vestidor.
(function () {
  var R = window.Rompecocos, DATOS = window.ROMPECOCOS;
  var T = DATOS.textos;
  function t(clave, v) { return T[clave].replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function modo() { return Sitio.esDeDia() ? T.dia : T.noche; }
  var $ = function (s) { return document.querySelector(s); };

  // ---------------- tablero jugable
  var franja = $("#franja"), medallero = $("#medallero");
  var ganadas = new Set(JSON.parse(Sitio.leer("rompecocos.medallas") || "[]"));
  var meta = null, movimientos = 0;

  function decir(texto, verde) {
    franja.textContent = texto;
    franja.classList.toggle("verde", !!verde);
  }
  function posibles() {
    return DATOS.dia3.map(function (d, i) { return [d, i]; }).filter(function (p) { return p[0] === Sitio.esDeDia(); }).map(function (p) { return p[1]; });
  }
  function pintarMedallero() {
    medallero.querySelectorAll(".medalla").forEach(function (b, i) {
      b.classList.toggle("ganada", ganadas.has(i));
      b.classList.toggle("imposible", DATOS.dia3[i] !== Sitio.esDeDia());
      b.setAttribute("aria-pressed", String(meta === i));
      b.setAttribute("aria-label", t(ganadas.has(i) ? "yaConseguida" : "sinConseguir", { nombre: DATOS.nombres3[i] }) +
        (DATOS.dia3[i] !== Sitio.esDeDia() ? T.deOtroModo : ""));
    });
  }

  var tablero = new R.Tablero($("#tablero"), { lado: 3, orden: DATOS.giros3[0][0], alMover: revisar });

  function revisar(fichas) {
    movimientos += fichas; // como el juego: arrastrar una línea de 3 suma 3
    var hallada = R.medallaDe(tablero.orden);
    if (!hallada) { decir(t(movimientos === 1 ? "movimiento" : "movimientos", { n: movimientos })); return; }
    var m = hallada.medalla, rebelde = DATOS.dia3[m] !== R.esDeDia(tablero.orden);
    var repetida = ganadas.has(m);
    ganadas.add(m);
    Sitio.anotar("rompecocos.medallas", JSON.stringify(Array.from(ganadas)));
    var esquina = (hallada.giro + tablero.giro) % 4;
    decir(t(repetida ? "repetida" : "conseguida", { nombre: DATOS.nombres3[m] }) +
      (esquina ? t("desde", { esquina: T.esquinas[esquina] }) : "") + (rebelde ? T.rebelde : ""), true);
    tablero.ola(DATOS.giros3[0][m]);
    pintarMedallero();
  }

  function repartir(objetivo) {
    var lista = posibles();
    var m = objetivo !== undefined ? objetivo : lista[Math.floor(Math.random() * lista.length)];
    var pasos = R.paseo(DATOS.giros3[0][m], 3, 8);
    var orden = pasos[pasos.length - 1];
    if (R.medallaDe(orden)) orden = pasos[pasos.length - 2];
    movimientos = 0;
    tablero.poner(orden);
  }

  function elegir(i) {
    if (DATOS.dia3[i] !== Sitio.esDeDia()) {
      decir(t("imposible", { nombre: DATOS.nombres3[i], modo: modo() }));
      return;
    }
    meta = i;
    repartir(i);
    decir(t("meta", { nombre: DATOS.nombres3[i] }));
    pintarMedallero();
  }

  DATOS.nombres3.forEach(function (nombre, i) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "medalla"; b.style.setProperty("--i", i); b.title = nombre;
    b.addEventListener("click", function () { elegir(i); });
    medallero.appendChild(b);
  });

  $("#revolver").addEventListener("click", function () {
    meta = null; movimientos = 0;
    tablero.poner(R.revuelto(Sitio.esDeDia()));
    decir(T.revuelto);
    pintarMedallero();
  });
  $("#pista").addEventListener("click", function () {
    var metas = meta !== null ? [meta] : posibles();
    if (R.medallaDe(tablero.orden)) { decir(T.yaArmado); return; }
    if (meta === null) { meta = metas[0]; pintarMedallero(); }
    var siguiente = R.siguientePaso(tablero.orden, DATOS.giros3[0][meta]);
    if (!siguiente) { decir(T.sinCamino); return; }
    var ficha = siguiente[tablero.hueco()];
    var i = tablero.orden.indexOf(ficha);
    tablero.moverLinea(i, tablero.direccionAlHueco(i));
  });
  $("#girar").addEventListener("click", function () {
    tablero.girar();
  });
  document.addEventListener("cambio-modo", function () {
    meta = null;
    repartir();
    pintarMedallero();
    decir(t("cambioModo", { modo: modo() }));
  });
  repartir();
  pintarMedallero();
  decir(T.inicio);

  // ---------------- soluciones que se arman solas
  var demos = Array.from(document.querySelectorAll("[data-demo]")).map(function (nodo) {
    var patron = DATOS.patrones4[nodo.dataset.demo];
    var demo = { t: new R.Tablero(nodo, { lado: 4, orden: patron, fijo: true }), patron: patron, cola: [], pausa: 4, visible: !window.IntersectionObserver };
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { demo.visible = e[0].isIntersecting; }).observe(nodo);
    return demo;
  });
  function mover() {
    if (document.hidden) return;
    demos.forEach(function (d) {
      if (!d.visible) return;
      if (d.pausa > 0) { d.pausa--; return; }
      if (!d.cola.length) {
        d.cola = R.paseo(d.patron, 4, 10).reverse();
        d.t.poner(d.cola.shift());
        d.pausa = 2;
        return;
      }
      d.t.orden = d.cola.shift();
      d.t.colocar();
      if (!d.cola.length) { d.t.ola(d.patron); d.pausa = 8; }
    });
  }
  setInterval(mover, 280);

  // ---------------- vestidor
  var vestido = new R.Tablero($("#vestido"), { lado: 3, orden: DATOS.giros3[0][2] });
  var materiales = $("#materiales"), tapices = $("#tapices"), pie = $("#requisito");
  function pintarVestidor() {
    var modo = Sitio.esDeDia() ? "dia" : "noche";
    materiales.querySelectorAll("button").forEach(function (b, m) {
      b.style.backgroundImage = "url(" + Sitio.base + "img/fichas/" + m + "/" + modo + "/1.png)";
      b.setAttribute("aria-pressed", String(vestido.material === m));
    });
    tapices.querySelectorAll("button").forEach(function (b) {
      var cual = b.dataset.tapiz;
      if (cual) b.style.backgroundImage = "url(" + Sitio.base + "img/tapices/" + cual + "_" + vestido.material + "_" + modo + ".png)";
      b.setAttribute("aria-pressed", String(vestido.tapiz === cual));
    });
    var datos = DATOS.materiales[vestido.material];
    pie.textContent = datos[0] + ": " + datos[1];
  }
  DATOS.materiales.forEach(function (d, m) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "muestra"; b.title = d[0]; b.setAttribute("aria-label", t("material", { nombre: d[0] }));
    b.addEventListener("click", function () { vestido.material = m; vestido.vestir(); pintarVestidor(); });
    materiales.appendChild(b);
  });
  [""].concat(DATOS.tapicesMuestra).forEach(function (cual) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "muestra" + (cual ? "" : " ninguno"); b.dataset.tapiz = cual;
    var nombre = cual ? DATOS.nombresTapiz[cual] : T.sinTapiz;
    b.title = nombre; b.setAttribute("aria-label", t("tapiz", { nombre: nombre }));
    if (!cual) b.textContent = "✕";
    b.addEventListener("click", function () { vestido.tapiz = cual; vestido.vestir(); pintarVestidor(); });
    tapices.appendChild(b);
  });
  $("#ver-fichas").addEventListener("click", function () {
    var sin = $("#vestido").classList.toggle("sin-fichas");
    this.setAttribute("aria-checked", String(!sin));
  });
  document.addEventListener("cambio-modo", pintarVestidor);
  vestido.tapiz = "mandala";
  vestido.vestir();
  pintarVestidor();
})();
