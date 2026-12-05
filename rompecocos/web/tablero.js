// El tablero deslizante del juego: mismas reglas y tiempos que marco_de_fichas.gd y ficha.gd.
// Los patrones de cada giro vienen de datos-tablero.js, generado desde el código del juego.
(function () {
  var DATOS = window.ROMPECOCOS;
  var MARCOS = { 3: 102, 4: 134 };
  // direcciones: 0 derecha, 1 abajo, 2 izquierda, 3 arriba
  var PASOS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

  function Tablero(nodo, opciones) {
    var yo = this;
    this.nodo = nodo;
    this.lado = opciones.lado;
    this.fijo = !!opciones.fijo;
    this.material = 0;
    this.tapiz = "";
    this.giro = 0; // vista girada 0..3 (botón de girar)
    this.vueltas = 0;
    this.alMover = opciones.alMover || function () {};
    this.orden = opciones.orden.slice();
    nodo.textContent = "";
    nodo.classList.add("tablero");
    if (this.fijo) nodo.classList.add("fijo");
    nodo.style.setProperty("--marco", MARCOS[this.lado]);
    this.capa = document.createElement("div");
    this.capa.className = "tapiz";
    nodo.appendChild(this.capa);
    this.fichas = {};
    for (var n = 1; n < this.lado * this.lado; n++) {
      var f = document.createElement(this.fijo ? "div" : "button");
      f.className = "ficha";
      if (!this.fijo) { f.type = "button"; f.tabIndex = -1; f.setAttribute("aria-label", DATOS.textos.ficha.replace("{n}", n)); }
      f.dataset.n = n;
      nodo.appendChild(f);
      this.fichas[n] = f;
    }
    if (!this.fijo) this.escuchar();
    document.addEventListener("cambio-modo", function () { yo.vestir(); });
    this.vestir();
    this.colocar();
  }

  Tablero.prototype.vestir = function () {
    var modo = Sitio.esDeDia() ? "dia" : "noche", base = Sitio.base + "img/", m = this.material;
    var marco = m ? "marcos/" + m + "_" + modo : "marco_" + this.lado;
    this.nodo.style.backgroundImage = "url(" + base + marco + ".png)";
    this.capa.style.backgroundImage = this.tapiz ? "url(" + base + "tapices/" + this.tapiz + "_" + m + "_" + modo + ".png)" : "none";
    for (var n in this.fichas) this.fichas[n].style.backgroundImage = "url(" + base + "fichas/" + m + "/" + modo + "/" + n + ".png)";
  };

  // como en el juego, gira el marco entero (fichas y cifras incluidas), un cuarto en sentido horario
  Tablero.prototype.girar = function () {
    this.vueltas++;
    this.giro = this.vueltas % 4;
    this.nodo.style.rotate = this.vueltas * 90 + "deg";
  };

  Tablero.prototype.colocar = function () {
    for (var i = 0; i < this.orden.length; i++) {
      var n = this.orden[i];
      if (!n) continue;
      this.fichas[n].style.setProperty("--f", Math.floor(i / this.lado));
      this.fichas[n].style.setProperty("--c", i % this.lado);
    }
  };

  Tablero.prototype.poner = function (orden) {
    var yo = this;
    this.orden = orden.slice();
    for (var n in this.fichas) this.fichas[n].style.transition = "none";
    this.colocar();
    void this.nodo.offsetWidth;
    for (var m in yo.fichas) yo.fichas[m].style.transition = "";
  };

  Tablero.prototype.hueco = function () { return this.orden.indexOf(0); };

  // mueve la línea desde la ficha de la casilla `inicio` hacia el hueco, en la dirección `dir`
  Tablero.prototype.moverLinea = function (inicio, dir) {
    var L = this.lado, nulo = this.hueco();
    var df = Math.floor(nulo / L) - Math.floor(inicio / L), dc = nulo % L - inicio % L;
    var paso = PASOS[dir], distancia = paso[0] ? df * paso[0] : dc * paso[1];
    if (distancia <= 0 || (paso[0] ? dc : df) !== 0) return false;
    var salto = paso[0] * L + paso[1];
    for (var i = nulo; i !== inicio; i -= salto) this.orden[i] = this.orden[i - salto];
    this.orden[inicio] = 0;
    this.colocar();
    this.alMover(distancia);
    return true;
  };

  Tablero.prototype.vecino = function (dir) {
    var L = this.lado, nulo = this.hueco(), paso = PASOS[dir];
    var f = Math.floor(nulo / L) - paso[0], c = nulo % L - paso[1];
    if (f < 0 || f >= L || c < 0 || c >= L) return false;
    return this.moverLinea(f * L + c, dir);
  };

  Tablero.prototype.linea = function (dir) {
    var L = this.lado, nulo = this.hueco(), f = Math.floor(nulo / L), c = nulo % L;
    var inicio = [f * L, c, f * L + L - 1, (L - 1) * L + c][dir];
    return inicio !== nulo && this.moverLinea(inicio, dir);
  };

  Tablero.prototype.direccionAlHueco = function (i) {
    var L = this.lado, nulo = this.hueco();
    if (Math.floor(i / L) === Math.floor(nulo / L)) return nulo > i ? 0 : 2;
    if (i % L === nulo % L) return nulo > i ? 1 : 3;
    return -1;
  };

  Tablero.prototype.fallar = function (ficha) {
    if (!ficha.animate) return;
    ficha.animate([{ scale: 1 }, { scale: 1.1 }, { scale: 1 }], { duration: 200, easing: "cubic-bezier(.33,1,.68,1)" });
  };

  Tablero.prototype.escuchar = function () {
    var yo = this, gesto = null;
    function deTablero(dir) { return (dir - yo.giro + 4) % 4; }
    this.nodo.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      gesto = { x: e.clientX, y: e.clientY, ficha: e.target.closest(".ficha"), hecho: false };
      yo.nodo.setPointerCapture(e.pointerId);
      yo.nodo.focus({ preventScroll: true });
      e.preventDefault();
    });
    this.nodo.addEventListener("pointermove", function (e) {
      if (!gesto || gesto.hecho) return;
      var dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
      if (Math.hypot(dx, dy) < 16) return;
      gesto.hecho = true;
      var dir = deTablero(Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 1 : 3) : (dx > 0 ? 0 : 2));
      // deslizar una ficha mueve su línea; si no puede ir hacia ahí (o se desliza fuera), la vecina del hueco
      if (!gesto.ficha || !yo.moverLinea(yo.orden.indexOf(+gesto.ficha.dataset.n), dir)) yo.vecino(dir);
    });
    this.nodo.addEventListener("pointerup", function () {
      if (gesto && !gesto.hecho && gesto.ficha) {
        var i = yo.orden.indexOf(+gesto.ficha.dataset.n), dir = yo.direccionAlHueco(i);
        if (dir < 0 || !yo.moverLinea(i, dir)) yo.fallar(gesto.ficha);
      }
      gesto = null;
    });
    this.nodo.addEventListener("pointercancel", function () { gesto = null; });
    this.nodo.addEventListener("keydown", function (e) {
      var teclas = { ArrowRight: 0, d: 0, ArrowDown: 1, s: 1, ArrowLeft: 2, a: 2, ArrowUp: 3, w: 3 };
      var dir = teclas[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (dir === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.shiftKey) yo.linea(deTablero(dir)); else yo.vecino(deTablero(dir));
    });
    // clic sintetizado por tecnologías de apoyo (sin puntero)
    this.nodo.addEventListener("click", function (e) {
      var ficha = e.target.closest(".ficha");
      if (e.detail !== 0 || !ficha) return;
      var i = yo.orden.indexOf(+ficha.dataset.n), dir = yo.direccionAlHueco(i);
      if (dir < 0 || !yo.moverLinea(i, dir)) yo.fallar(ficha);
    });
  };

  // orden en que late la ola de victoria (_orden_de_ola)
  function ordenDeOla(patron, lado) {
    var filas = patron.filter(Boolean), columnas = [];
    for (var i = 0; i < patron.length; i++) {
      var v = patron[(i % lado) * lado + Math.floor(i / lado)];
      if (v) columnas.push(v);
    }
    function deParidad(l) {
      var a = l.filter(function (n) { return n % 2 === l[0] % 2; }), b = l.filter(function (n) { return n % 2 !== l[0] % 2; });
      var sube = function (x) { return x.every(function (n, j) { return !j || x[j - 1] < n; }); };
      return a.length > 1 && b.length > 1 && String(l) === String(a.concat(b)) && sube(a) && sube(b);
    }
    if (deParidad(filas)) return filas;
    if (deParidad(columnas)) return columnas;
    var orden = patron.filter(Boolean).sort(function (a, b) { return a - b; });
    if (patron[0] === orden.length) orden.reverse();
    return orden;
  }

  // como ola_de_victoria: cada ficha crece a 1.25 desde su centro (150 ms de ida y 150 de vuelta), y la
  // ola se reparte en 1 s
  var ESCALA_OLA = 1.25, MEDIO_LATIDO = 150, SUAVE = "cubic-bezier(.33,1,.68,1)";
  Tablero.prototype.ola = function (patron) {
    var yo = this, orden = ordenDeOla(patron, this.lado), paso = Math.min(200, Math.max(40, 1000 / orden.length));
    orden.forEach(function (n, i) {
      var f = yo.fichas[n];
      if (!f.animate) return;
      f.animate([{ scale: 1, zIndex: 1, easing: SUAVE }, { scale: ESCALA_OLA, zIndex: 1, easing: SUAVE }, { scale: 1, zIndex: 1 }],
        { duration: 2 * MEDIO_LATIDO, delay: paso * i });
    });
  };

  // ---------------------------------------------------------------- reglas del 3x3

  function esDeDia(orden) { // día = inversiones pares (3x3 y 5x5)
    var f = orden.filter(Boolean), n = 0;
    for (var i = 0; i < f.length; i++) for (var j = i + 1; j < f.length; j++) if (f[i] > f[j]) n++;
    return n % 2 === 0;
  }

  function medallaDe(orden) {
    var texto = String(orden);
    for (var r = 0; r < 4; r++) {
      var lista = DATOS.giros3[r];
      for (var m = 0; m < lista.length; m++) if (String(lista[m]) === texto) return { medalla: m, giro: r };
    }
    return null;
  }

  function vecinos(estado) {
    var nulo = estado.indexOf("0"), f = Math.floor(nulo / 3), c = nulo % 3, salida = [];
    PASOS.forEach(function (p) {
      var nf = f + p[0], nc = c + p[1];
      if (nf < 0 || nf > 2 || nc < 0 || nc > 2) return;
      var a = estado.split(""), j = nf * 3 + nc;
      a[nulo] = a[j]; a[j] = "0";
      salida.push(a.join(""));
    });
    return salida;
  }

  // primer paso del camino más corto de `orden` a `meta`; null si ya está o no se llega. La búsqueda
  // (desde la meta, por todo el 3x3 alcanzable) se hace una vez por meta: las pistas siguientes solo consultan
  var caminos = {};
  function arbolDe(fin) {
    if (caminos[fin]) return caminos[fin];
    var hacia = new Map([[fin, null]]), cola = [fin];
    for (var i = 0; i < cola.length; i++) {
      var v = vecinos(cola[i]);
      for (var k = 0; k < v.length; k++) if (!hacia.has(v[k])) { hacia.set(v[k], cola[i]); cola.push(v[k]); }
    }
    return (caminos[fin] = hacia);
  }
  function siguientePaso(orden, meta) {
    var paso = arbolDe(meta.join("")).get(orden.join(""));
    return paso ? paso.split("").map(Number) : null;
  }

  // unos pasos al azar desde un patrón, sin deshacer el anterior: devuelve todos los estados
  function paseo(patron, lado, pasos) {
    var estados = [patron.slice()], anterior = -1;
    while (estados.length <= pasos) {
      var a = estados[estados.length - 1], nulo = a.indexOf(0), f = Math.floor(nulo / lado), c = nulo % lado;
      var opciones = PASOS.map(function (p) {
        var nf = f + p[0], nc = c + p[1];
        return nf < 0 || nf >= lado || nc < 0 || nc >= lado ? -1 : nf * lado + nc;
      }).filter(function (j) { return j >= 0 && j !== anterior; });
      var j = opciones[Math.floor(Math.random() * opciones.length)], b = a.slice();
      b[nulo] = b[j]; b[j] = 0;
      anterior = nulo;
      estados.push(b);
    }
    return estados;
  }

  function revuelto(deDia) {
    var o = [1, 2, 3, 4, 5, 6, 7, 8];
    do {
      for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
      if (esDeDia(o) !== deDia) { var u = o[0]; o[0] = o[1]; o[1] = u; }
    } while (medallaDe(o.concat(0)));
    return o.concat(0);
  }

  window.Rompecocos = { Tablero: Tablero, esDeDia: esDeDia, medallaDe: medallaDe, siguientePaso: siguientePaso, paseo: paseo, revuelto: revuelto };
})();
