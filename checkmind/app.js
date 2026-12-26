// Checkmind AI: one scene, driven entirely by the audio clock. No dependencies.
(() => {
  "use strict";

  const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  const UI = {
    es: {
      live: "Al aire", off: "En pausa", start: "Escuchar", scene: "Escena",
      play: "Reproducir (espacio)", pause: "Pausar (espacio)", prev: "Jugada anterior (coma)",
      next: "Jugada siguiente (punto)", flip: "Girar el tablero (F)", speed: "Velocidad",
      seek: "Posición en la escena", board: "Tablero", white: "Blancas", black: "Negras",
      last: "última jugada", took: "Tiempo que tardó en responder", check: "jaque",
      day: "Cambiar a modo día", night: "Cambiar a modo noche",
      narrator: "Narrador", analyst: "Analista",
      wrote: (p, m) => `Lo que ${p} escribió al jugar ${m}`, original: (t) => `Tardó ${t}. Texto original en inglés.`,
      none: "No publicó ninguna explicación.", of: "de",
      credit: ["Partida y razonamientos: Kaggle Game Arena, ", ["«Chess Gameplay»", "https://www.kaggle.com/datasets/kaggle/chess-text-gameplay"], ", ",
        ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"], ". Narración añadida por Checkmind AI."],
      apart: "Sin afiliación con Kaggle ni con los creadores de los modelos.",
      ai: "Guion y voces generados con IA", marks: "«»", by: "de",
      noScenes: "Todavía no hay partidas para escuchar.",
      noData: "No se pudo cargar la partida. Recarga la página para intentarlo de nuevo.",
      noAudio: "No se pudo cargar el audio. Recarga la página para intentarlo de nuevo.",
    },
    en: {
      live: "On air", off: "Paused", start: "Listen", scene: "Scene",
      play: "Play (space)", pause: "Pause (space)", prev: "Previous move (comma)",
      next: "Next move (period)", flip: "Flip the board (F)", speed: "Speed",
      seek: "Position in the scene", board: "Board", white: "White", black: "Black",
      last: "last move", took: "Time taken to answer", check: "check",
      day: "Switch to light mode", night: "Switch to dark mode",
      narrator: "Play-by-play", analyst: "Analyst",
      wrote: (p, m) => `What ${p} wrote when playing ${m}`, original: (t) => `It took ${t}.`,
      none: "It published no explanation.", of: "of",
      credit: ["Game and reasoning: Kaggle Game Arena, ", ["“Chess Gameplay”", "https://www.kaggle.com/datasets/kaggle/chess-text-gameplay"], ", ",
        ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"], ". Commentary added by Checkmind AI."],
      apart: "Not affiliated with Kaggle or the makers of the models.",
      ai: "Script and voices generated with AI", marks: "“”", by: "by",
      noScenes: "There are no games to listen to yet.",
      noData: "The game could not be loaded. Reload the page to try again.",
      noAudio: "The audio could not be loaded. Reload the page to try again.",
    },
  };
  // Who makes each model: many listeners know ChatGPT but not "o3"
  const MAKERS = [[/^Claude/, "Anthropic"], [/^(o\d|GPT)/i, "OpenAI (ChatGPT)"], [/^(Gemini|Gemma)/, "Google"],
    [/^Grok/, "xAI"], [/^DeepSeek/i, "DeepSeek"], [/^Qwen/i, "Alibaba"], [/^Kimi/i, "Moonshot AI"]];
  const EARLY = 0.08;   // captions appear a touch before the sound, never after it
  const LINGER = 0.7;   // a reaction stays readable this long after it ends
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const audio = $("audio");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  let S = null;            // scene
  let t = UI.es;
  let flipped = false;
  let grids = [];          // grids[i]: the board after i moves, square -> piece letter
  let drawn = {};          // what is on screen, to touch the DOM only on change
  let lanes = [];
  let quotes = [];         // every quotation of a player, in order

  // ---------- board ----------
  function readFen(fen) {
    const out = new Map();
    fen.split(" ")[0].split("/").forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) f += +ch;
        else out.set("abcdefgh"[f++] + (8 - r), ch);
      }
    });
    return out;
  }
  const spot = (sq) => {
    const f = "abcdefgh".indexOf(sq[0]), r = 8 - +sq[1];
    return flipped ? [7 - f, 7 - r] : [f, r];
  };
  const place = (node, x, y) => { node.style.transform = `translate(${x * 100}%, ${y * 100}%)`; };

  function drawBoard(n) {
    const board = $("tablero");
    const mv = n ? S.moves[n - 1] : S.start.move;
    board.replaceChildren();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const f = flipped ? 7 - x : x, r = flipped ? 7 - y : y;
      const name = "abcdefgh"[f] + (8 - r);
      const sq = el("div", "casilla" + ((f + r) % 2 ? " o" : ""));
      sq.dataset.sq = name;
      if (mv && (name === mv.from || name === mv.to)) sq.classList.add("m");
      if (mv && mv.check === name) sq.classList.add("j");
      if (y === 7) sq.append(el("i", "", name[0]));
      if (x === 0) sq.append(el("u", "", name[1]));
      board.append(sq);
    }
    for (const [name, p] of grids[n]) {
      const white = p === p.toUpperCase();
      const node = el("div", "pieza " + (white ? "b" : "n"), GLYPH[p.toLowerCase()] + "\uFE0E");
      node.dataset.en = name;
      node.dataset.p = p;
      place(node, ...spot(name));
      board.append(node);
    }
    board.setAttribute("aria-label", mv
      ? `${t.board}: ${t.last} ${mv.san}${mv.check ? ", " + t.check : ""}` : t.board);
  }

  function slide(now) {
    const next = S.moves[drawn.done];
    const node = next && document.querySelector(`.pieza[data-en="${next.from}"]`);
    if (!node) return;
    const live = now > next.at && !calm.matches;
    const k = live ? (now - next.at) / (next.land - next.at) : 0;
    const e = k * k * (3 - 2 * k);
    const [x0, y0] = spot(next.from), [x1, y1] = spot(next.to);
    node.classList.toggle("viva", live);
    place(node, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
  }

  // ---------- players ----------
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const long = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min` + (s % 60 >= 1 ? ` ${Math.floor(s % 60)} s` : ""));
  // A figurine reads the same in both languages, unlike Cd7 / Nd7
  const figure = (mv) => mv.san.replace(/[KQRBN]/g, (c) => GLYPH[c.toLowerCase()] + "\uFE0E");

  function drawPlayers(now) {
    for (const [id, side] of [["arriba", flipped ? "white" : "black"], ["abajo", flipped ? "black" : "white"]]) {
      const box = $(id);
      const mine = [S.start.move, ...S.moves].filter((m) => m && m.side === side);
      const started = mine.filter((m) => m === S.start.move || now >= m.clock[0]);
      const mv = started[started.length - 1];
      const played = mv && (mv === S.start.move || now >= mv.land);
      let clock = "", running = false;
      if (mv && mv.time != null) {
        const [a, b] = mv.clock || [0, 0];
        running = !played;
        const k = played || b <= a ? 1 : Math.min(1, (now - a) / (b - a));
        clock = mmss(mv.time * k);
      }
      const key = [side, played && mv.ply, clock, running].join();
      if (box.dataset.key === key) continue;
      box.dataset.key = key;
      box.classList.toggle("corre", running);
      box.querySelector(".bot").className = "bot " + side;
      box.querySelector("b").textContent = S[side];
      const maker = MAKERS.find(([name]) => name.test(S[side]));
      box.querySelector(".casa").textContent = maker ? `${t.by} ${maker[1]}` : "";
      box.querySelector(".jugada").textContent = played ? figure(mv) : "";
      box.querySelector("time").textContent = clock;
      box.querySelector("time").title = t.took;
    }
  }

  // A commentator quotes a player: its robot says it, in its own balloon
  function drawQuotes(now) {
    for (const [id, side] of [["arriba", flipped ? "white" : "black"], ["abajo", flipped ? "black" : "white"]]) {
      const box = $(id), balloon = box.querySelector(".dice");
      const said = now || !audio.paused
        ? quotes.findLast((q) => q.start - EARLY <= now && now <= Math.max(q.end + LINGER, q.start + 2.5)) : null;
      const text = said && said.side === side ? t.marks[0] + said.text + t.marks[1] : "";
      if (balloon.textContent !== text) balloon.textContent = text;
      balloon.hidden = !text;
      balloon.classList.toggle("larga", text.length > 55);
      box.classList.toggle("cita-viva", !!text);
    }
  }

  // ---------- captions ----------
  // Quoted words leave the commentator's box: the robot's balloon shows them
  function caption(turn) {
    const cut = turn.quotes || [];
    return turn.words.flatMap((w, i) => {
      const q = cut.find((x) => i >= x.from && i <= x.to);
      if (!q) return [w];
      return i === q.from ? [["«…»", w[1], turn.words[q.to][2]]] : [];
    });
  }
  function buildLanes() {
    quotes = S.turns.flatMap((x) => x.quotes || []);
    lanes = S.cast.map((c) => {
      const box = el("div", "voz");
      const head = el("h2", "", c.name);
      const role = t[c.role] || c.role;
      if (role) head.append(el("small", "", role));
      const body = el("p");
      box.append(head, body);
      // every line of this voice, its reactions included
      const lines = [];
      for (const turn of S.turns) {
        if (turn.speaker === c.name) lines.push({ ...turn, words: caption(turn), over: false });
        for (const r of turn.reactions) {
          if (r.speaker === c.name) lines.push({ ...r, words: [[r.text, r.start, r.end]], over: true });
        }
      }
      lines.sort((a, b) => a.start - b.start);
      return { box, body, lines, line: null, spans: [] };
    });
    $("voces").replaceChildren(...lanes.map((l) => l.box));
  }

  function drawLanes(now) {
    const turn = S.turns.findLast((x) => x.start - EARLY <= now) || S.turns[0];
    lanes.forEach((l, i) => l.box.classList.toggle("turno", S.cast[i].name === turn.speaker));
    for (const lane of lanes) {
      const line = now || !audio.paused ? lane.lines.findLast((l) => l.start - EARLY <= now) || null : null;
      if (line !== lane.line) {
        lane.line = line;
        lane.spans = [];
        lane.body.replaceChildren();
        if (line) {
          const size = line.words.reduce((n, w) => n + w[0].length + 1, 0);
          lane.body.className = line.over ? "encima" : `t${size < 32 ? 1 : size < 75 ? 2 : size < 135 ? 3 : 4}`;
          if (line.whisper) lane.body.classList.add("susurro");
          lane.spans = line.words.map((w) => el("span", "", w[0]));
          lane.spans.forEach((s) => lane.body.append(s, " "));
        } else lane.body.className = "";
      }
      const speaking = !!line && now <= line.end + (line.over ? LINGER : 0.15);
      lane.box.classList.toggle("habla", speaking);
      const latest = line ? line.words.findLastIndex((w) => w[1] - EARLY <= now) : -1;
      lane.spans.forEach((s, i) => {
        s.classList.toggle("dicha", i <= latest);
        s.classList.toggle("ahora", i === latest && now < line.words[i][2]);
      });
    }
  }

  // ---------- the model's explanation ----------
  // Small, safe subset of Markdown: paragraphs, lists and bold. Always inserted as text.
  function inline(node, text) {
    text.split(/\*\*(.+?)\*\*/g).forEach((part, i) => {
      if (part) node.append(i % 2 ? el("strong", "", part) : part);
    });
    return node;
  }
  function markdown(text) {
    const out = [];
    let list = null, para = null;
    for (const raw of text.split("\n")) {
      const line = raw.trim();
      const item = line.match(/^([-*•]|\d+\.)\s+(.*)/);
      if (!line) { para = null; continue; }
      if (item) {
        const tag = /\d/.test(item[1]) ? "ol" : "ul";
        const nested = /^\s+/.test(raw) && list && list.lastElementChild;
        if (nested) {
          let sub = list.lastElementChild.querySelector("ul");
          if (!sub) list.lastElementChild.append(sub = el("ul"));
          sub.append(inline(el("li"), item[2]));
        } else {
          if (!list || list.localName !== tag) {
            out.push(list = el(tag));
            if (tag === "ol") list.start = parseInt(item[1], 10);
          }
          list.append(inline(el("li"), item[2]));
        }
        para = null;
      } else {
        list = null;
        if (para) inline(para, " " + line);
        else out.push(para = inline(el("p"), line.replace(/^#+\s*/, "")));
      }
    }
    return out;
  }

  function drawExplanation(n) {
    const mv = n ? S.moves[n - 1] : S.start.move;
    $("explicacion").hidden = !mv;
    if (!mv) return;
    $("explicacion-titulo").textContent = t.wrote(S[mv.side], figure(mv));
    $("explicacion-nota").textContent = mv.time != null ? t.original(long(mv.time)) : "";
    const box = $("explicacion-texto");
    box.replaceChildren(...(mv.text ? markdown(mv.text) : [el("p", "", t.none)]));
    box.lang = mv.text ? "en" : S.lang;
    box.scrollTop = 0;
  }

  // ---------- timeline: the recording itself, one voice above and the other below ----------
  function buildTimeline() {
    const step = 0.1, w = S.duration / step;
    const talk = lanes.map((l) => l.lines);
    const d = ["", ""];
    // Quiet passages stay visible: scale to the 95th percentile and soften the peaks
    const loud = [...S.levels].sort((a, b) => a - b)[Math.floor(S.levels.length * 0.95)] || 1;
    S.levels.forEach((v, i) => {
      const at = i * step;
      const h = Math.max(0.8, Math.min(1, v / loud) ** 0.7 * 29);
      talk.forEach((lines, k) => {
        const line = lines.find((l) => at >= l.start - step && at <= l.end);
        if (line && k < 2) d[k] += `M${(i + 0.5).toFixed(1)} 30v${((k ? 1 : -1) * (line.over ? h / 2 : h)).toFixed(1)}`;
      });
    });
    const svg = $("onda");
    svg.setAttribute("viewBox", `0 0 ${w} 60`);
    const paths = (cls) => d.map((p, k) => `<path class="v${k} ${cls}" d="${p}"/>`).join("");
    // Only numbers built above reach this string
    svg.innerHTML = `<clipPath id="oido"><rect id="oido-r" x="0" y="0" width="0" height="60"/></clipPath>
      ${paths("fondo")}<g clip-path="url(#oido)">${paths("")}</g><line class="cursor" y1="0" y2="60"/>`;
    $("barra").max = S.duration;
    $("marcas").replaceChildren(...S.moves.map((mv) => {
      const b = el("button", "", figure(mv));
      b.type = "button";
      b.addEventListener("click", () => seek(mv.land));
      return b;
    }));
    layMarks();
  }

  function layMarks() {
    if (!S) return;
    const width = $("cinta").clientWidth;
    const marks = [...$("marcas").children];
    // a whole game has no room for every label: only the current move keeps its own
    $("marcas").classList.toggle("densa", width / marks.length < 60);
    marks.forEach((b, i) => {
      const x = (S.moves[i].land / S.duration) * width;
      b.style.left = `${x}px`;
      const next = i + 1 < marks.length ? (S.moves[i + 1].land / S.duration) * width : width;
      // no room before the next move: hang the label on the other side of its line
      b.classList.toggle("izquierda", x + b.offsetWidth > next && x > b.offsetWidth);
    });
  }

  // ---------- one frame: everything follows from the time ----------
  function render() {
    if (!S) return;
    const now = audio.currentTime;
    const done = S.moves.filter((m) => m.land <= now).length;
    if (drawn.done !== done || drawn.flipped !== flipped) {
      if (drawn.done !== done) drawExplanation(done);
      drawn = { ...drawn, done, flipped };
      drawBoard(done);
      [...$("marcas").children].forEach((b, i) => {
        b.classList.toggle("futura", i >= done);
        b.classList.toggle("actual", i === done - 1);
        b.tabIndex = i < done ? 0 : -1;
      });
    }
    slide(now);
    drawPlayers(now);
    drawQuotes(now);
    drawLanes(now);
    $("empezar").hidden = now > 0 || !audio.paused;
    const x = now / 0.1;
    $("oido-r").setAttribute("width", x);
    const cursor = document.querySelector(".onda .cursor");
    cursor.setAttribute("x1", x);
    cursor.setAttribute("x2", x);
    const clock = `${mmss(now)} ${t.of} ${mmss(S.duration)}`;
    if (drawn.clock !== clock) {
      drawn.clock = clock;
      $("tiempo").textContent = clock;
      $("barra").setAttribute("aria-valuetext", clock);
    }
    $("barra").value = now;
  }
  function loop() {
    render();
    if (!audio.paused) requestAnimationFrame(loop);
  }

  function status() {
    const on = !audio.paused;
    const text = on ? t.live : t.off;
    if ($("aire").textContent !== text) $("aire").textContent = text;
    $("aire").classList.toggle("encendido", on);
    $("tocar").classList.toggle("suena", on);
    $("tocar").title = on ? t.pause : t.play;
    $("tocar").setAttribute("aria-label", $("tocar").title);
  }

  // ---------- controls ----------
  function seek(time) {
    audio.currentTime = Math.max(0, Math.min(S.duration, time));
    render();
  }
  const toggle = () => (audio.paused ? audio.play().catch(() => status()) : audio.pause());
  function jump(way) {
    const now = audio.currentTime;
    const stops = [0, ...S.moves.map((m) => m.land)];
    const to = way > 0 ? stops.find((s) => s > now + 0.05) : stops.findLast((s) => s < now - 1);
    if (to != null || way < 0) seek(to ?? 0);
  }
  const flip = () => { flipped = !flipped; render(); };
  function faster(way) {
    const s = $("velocidad");
    s.selectedIndex = Math.max(0, Math.min(s.options.length - 1, s.selectedIndex + way));
    audio.playbackRate = +s.value;
  }

  $("tocar").addEventListener("click", toggle);
  $("empezar").addEventListener("click", toggle);
  $("tablero").addEventListener("click", toggle);
  $("anterior").addEventListener("click", () => jump(-1));
  $("siguiente").addEventListener("click", () => jump(1));
  $("girar").addEventListener("click", flip);
  $("velocidad").addEventListener("change", () => faster(0));
  $("barra").addEventListener("input", (e) => seek(+e.target.value));
  $("escenas").addEventListener("change", (e) => load(e.target.value));
  // After a mouse click the space bar should go back to play/pause
  document.addEventListener("click", (e) => {
    if (e.detail) e.target.closest("button")?.blur();
  });
  document.addEventListener("keydown", (e) => {
    if (!S || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("select")) return;
    if (e.key === " " && e.target.closest("button")) return;
    const act = {
      " ": toggle, k: toggle, ArrowLeft: () => seek(audio.currentTime - 5),
      ArrowRight: () => seek(audio.currentTime + 5), ",": () => jump(-1), ".": () => jump(1),
      Home: () => seek(0), End: () => seek(S.duration), f: flip, "+": () => faster(1), "-": () => faster(-1),
    }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!act) return;
    e.preventDefault();
    act();
  });
  audio.addEventListener("play", () => { status(); loop(); });
  for (const ev of ["pause", "ended"]) audio.addEventListener(ev, () => { status(); render(); });
  for (const ev of ["seeking", "seeked"]) audio.addEventListener(ev, render);
  audio.addEventListener("error", () => S && notice(t.noAudio));
  addEventListener("resize", layMarks);

  // ---------- loading ----------
  function notice(text) {
    $("aviso").textContent = text || "";
    $("aviso").hidden = !text;
  }

  async function load(id) {
    audio.pause();
    const base = `datos/${encodeURIComponent(id)}/`;
    let scene;
    try {
      const res = await fetch(base + "escena.json");
      if (!res.ok) throw new Error(res.status);
      scene = await res.json();
    } catch (_) {
      return notice(t.noData);
    }
    S = scene;
    t = UI[S.lang] || UI.es;
    drawn = {};
    grids = [S.start.fen, ...S.moves.map((m) => m.fen)].map(readFen);
    document.documentElement.lang = S.lang;
    document.title = `${S.title} · Checkmind AI`;
    $("titulo").textContent = S.title;
    $("selector-rotulo").textContent = t.scene;
    $("empezar").textContent = t.start;
    $("velocidad").setAttribute("aria-label", t.speed);
    $("barra").setAttribute("aria-label", t.seek);
    for (const [b, text] of [["anterior", t.prev], ["siguiente", t.next], ["girar", t.flip]]) {
      $(b).title = text;
      $(b).setAttribute("aria-label", text);
    }
    // tema.js labels its button from these when the theme changes; relabel it now too
    const mode = $("cambio-modo");
    mode.dataset.dia = t.day;
    mode.dataset.noche = t.night;
    mode.title = mode.dataset[mode.dataset.destino] || "";
    mode.setAttribute("aria-label", mode.title);
    const credit = el("span");
    credit.append(...t.credit.map((c) => {
      if (typeof c === "string") return c;
      const a = el("a", "", c[0]);
      a.href = c[1];
      return a;
    }));
    $("creditos").replaceChildren(credit, el("span", "", t.ai), el("span", "", t.apart));
    $("ia").textContent = t.ai;
    for (const b of ["emision", "mandos", "creditos"]) $(b).hidden = false;
    for (const b of ["arriba", "abajo"]) $(b).dataset.key = "";
    notice("");
    audio.src = base + "audio.mp3";
    audio.defaultPlaybackRate = audio.playbackRate = +$("velocidad").value;
    buildLanes();
    buildTimeline();
    status();
    render();
    document.fonts?.ready.then(layMarks);
    const url = new URL(location);
    url.searchParams.set("escena", id);
    history.replaceState(null, "", url);
  }

  async function init() {
    let scenes = [];
    try {
      scenes = await (await fetch("datos/indice.json")).json();
    } catch (_) { /* nothing prepared yet */ }
    if (!scenes.length) return notice(t.noScenes);
    const repeated = (s) => scenes.filter((x) => x.title === s.title && x.lang === s.lang).length > 1;
    const mixed = scenes.some((s) => s.lang !== scenes[0].lang);
    const language = { es: "español", en: "English" };
    $("escenas").replaceChildren(...scenes.map((s) => {
      const o = el("option", "", s.title + (mixed ? ` · ${language[s.lang]}` : "") + (repeated(s) ? ` (${s.id})` : ""));
      o.value = s.id;
      return o;
    }));
    $("selector").hidden = scenes.length < 2;
    $("titulo").hidden = scenes.length > 1;
    const wanted = new URLSearchParams(location.search).get("escena");
    const id = scenes.some((s) => s.id === wanted) ? wanted : scenes[0].id;
    $("escenas").value = id;
    await load(id);
  }
  init();
})();
