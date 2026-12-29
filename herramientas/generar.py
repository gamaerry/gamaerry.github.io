#!/usr/bin/env python3
"""Genera las páginas de rompecocos/ a partir de datos.json, plantillas/ y textos/<idioma>/.
No necesita el repo del juego. La salida se commitea: GitHub Pages la sirve tal cual."""
import json, os, re
from html import escape
from pathlib import Path
from string import Template

AQUI = Path(__file__).resolve().parent
SITIO = AQUI.parent / "rompecocos"
PLAY = "https://play.google.com/store/apps/details?id=gamaerry.ochofichas"
DEMOS = (0, 1, 2, 12, 14)  # filas, serpiente, espiral, diagonal e impares-pares, en el 4x4
TAPICES_MUESTRA = ["sol", "luna", "mandala", "ola_kanagawa", "animales", "tetrominos", "colmena", "circuito"]
FOTOS = {
    "es": {"dia4": "Tablero de 4×4 en modo día", "noche4": "Tablero de 4×4 en modo noche",
           "panel4": "Tablero de 4×4 junto a su panel de medallas", "color": "Partida de Color sprint",
           "contrarreloj": "Contrarreloj con tres corazones y el tiempo restante",
           "multijugador": "Partida multijugador con los tableros de los rivales",
           "obsidiana": "Tablero de obsidiana", "personalizacion": "Selección de materiales y tapices"},
    "en": {"dia4": "4×4 board in day mode", "noche4": "4×4 board in night mode",
           "panel4": "4×4 board next to its medal panel", "color": "A Color sprint game",
           "contrarreloj": "Time attack with three hearts and the time left",
           "multijugador": "A multiplayer game showing the rivals' boards",
           "obsidiana": "Obsidian board", "personalizacion": "Material and background selection"},
}
PORTADAS = {
    "es": {"titulo": "Rompecocos · rompecabezas deslizante con muchas soluciones",
           "descripcion": "Rompecabezas deslizante para Android: 79 medallas, modo día y noche, contrarreloj y multijugador. Sin anuncios."},
    "en": {"titulo": "Rompecocos · sliding puzzle with many solutions",
           "descripcion": "Sliding tile puzzle for Android: 79 medals, day and night modes, time attack and multiplayer. No ads."},
}
CARPETAS = {"es": "", "en": "en/"}
IDIOMAS = list(CARPETAS)
MARCOS = {2: 70, 3: 102, 4: 134, 5: 166}
PAGINAS_WIKI = ["index", "basicos", "medallas", "trucos", "color-sprint", "contrarreloj", "multijugador",
                "personalizacion", "logros", "semillas-y-ajustes", "consejos", "novedades"]


def foto(web, idioma, nombre):
    base = f"{web}img/capturas/{idioma}/{nombre}"
    return (f'<img src="{base}-640.webp" srcset="{base}-640.webp 640w, {base}-1280.webp 1280w" '
            f'sizes="(max-width: 760px) 100vw, 520px" width="640" height="300" loading="lazy" alt="{FOTOS[idioma][nombre]}">')


def leer_json(ruta):
    return json.loads((AQUI / ruta).read_text())


def plantilla(ruta):
    return Template((AQUI / ruta).read_text())


def diagrama(orden, dia, etiqueta, material=0):
    """Un tablero fijo hecho solo con HTML y CSS (diagramas.css), para que se vea sin JavaScript."""
    lado = int(len(orden) ** .5)
    fichas = "".join(f'<i class="ficha n{n}" style="--f:{i // lado};--c:{i % lado}"></i>' for i, n in enumerate(orden) if n)
    clase = f"m{material}" if material else ("dia" if dia else "noche")
    return (f'<div class="tablero fijo diagrama l{lado} {clase}" style="--marco:{MARCOS[lado]}" '
            f'role="img" aria-label="{escape(etiqueta)}">{fichas}</div>')


def css_diagramas():
    reglas = ["/* Generado por herramientas/generar.py: no editar a mano. */"]
    for modo in ("dia", "noche"):
        reglas += [f".diagrama.{modo}.l{lado}{{background-image:url(img/marco_{lado}.png)}}" for lado in MARCOS]
        reglas += [f".diagrama.{modo} .n{n}{{background-image:url(img/fichas/0/{modo}/{n}.png)}}" for n in range(1, 25)]
    for m in range(1, 8):
        reglas.append(f".diagrama.m{m}{{background-image:url(img/marcos/{m}_dia.png)}}")
        reglas += [f".diagrama.m{m} .n{n}{{background-image:url(img/fichas/{m}/dia/{n}.png)}}" for n in range(1, 9)]
    return "\n".join(reglas) + "\n"


def piezas_wiki(datos, idioma, textos, tablero, web):
    t, medallas = textos["t"], datos["medallas"]
    nombre = lambda x: x["nombre"][idioma]
    nombre_tablero = lambda clave: t["claveColor"] if int(clave) == 6 else f"{clave}×{clave}"
    modo = lambda dia: t["dia" if dia else "noche"]
    icono = lambda i: f'<span class="icono-medalla" style="--i:{i}"></span>'

    def ficha_medalla(patron, dia, titulo, lado, pie):
        return (f'<figure class="medalla-wiki">{diagrama(patron, dia, t["diagrama"].format(nombre=titulo, n=lado))}'
                f'<figcaption><strong>{titulo}</strong>{pie}</figcaption></figure>')

    secciones = []
    for clave, lista in medallas.items():
        dias = sum(m["dia"] for m in lista)
        fichas = "".join(ficha_medalla(m["patron"], m["dia"], nombre(m), int(clave), modo(m["dia"])) for m in lista)
        secciones.append(f'<h2 id="tablero-{clave}">{t["tablero"].format(n=clave)}</h2>\n'
                         f'<p>{t["cuenta"].format(total=len(lista), dia=dias, noche=len(lista) - dias)}</p>\n'
                         f'<div class="rejilla-medallas l{clave}">{fichas}</div>')
    color = "".join(f'<li>{icono(i)}{nombre(m)}</li>' for i, m in enumerate(datos["color"]))
    lista_color = f'<ul class="lista-color">{color}</ul>'
    secciones.append(f'<h2 id="color">{t["color"]}</h2>\n<p>{t["cuentaColor"].format(total=len(datos["color"]))} '
                     f'<a href="color-sprint.html">Color sprint</a>.</p>\n{lista_color}')

    rebelde = "".join(ficha_medalla(datos["giros"]["3"][1][i], not medallas["3"][i]["dia"], nombre(medallas["3"][i]), 3,
                                    modo(not medallas["3"][i]["dia"])) for i in (0, 1))

    materiales = "".join(
        f'<figure class="medalla-wiki">{diagrama(medallas["3"][0]["patron"], True, n, m)}'
        f'<figcaption><strong>{n}</strong>{r[0].upper() + r[1:]}</figcaption></figure>'
        for m, (n, r) in enumerate(tablero["materiales"]))
    tapices = []
    for tapiz in datos["tapices"]:
        pide = datos["requisitos_tapiz"].get(tapiz)
        if pide:
            frase = t["requisitoUna" if pide[1] == 1 else "requisito"].format(n=pide[1], tablero=nombre_tablero(pide[0]))
        else:
            frase = t["libre"]
        # «mesa» es un solo tapiz en el juego, con una imagen por tamaño: en la wiki sale una entrada por tamaño
        piezas = ([(f"mesa_{k}", etiqueta) for k, etiqueta in textos["tapicesMesa"].items()] if tapiz == "mesa"
                  else [(tapiz, textos["tapices"][tapiz])])
        for archivo, etiqueta in piezas:
            tapices.append(f'<figure class="tapiz-wiki"><img src="{web}img/tapices/todos/{archivo}.png" alt="" width="96" height="96" loading="lazy">'
                           f'<figcaption><strong>{etiqueta}</strong>{frase}</figcaption></figure>')

    def logros(multi):
        items = []
        for g in datos["logros"]:
            if g["multijugador"] != multi:
                continue
            marcas = [t["puntos"].format(n=g["puntos"])]
            if g["secreto"]:
                marcas.append(t["secreto"])
            if g["pasos"]:
                marcas.append(t["pasos"].format(n=g["pasos"]))
            items.append(f'<li class="logro" id="{g["id"]}"><img src="{web}img/logros/{g["id"]}.png" alt="" width="64" height="64" loading="lazy">'
                         f'<div><strong>{nombre(g)}</strong><p>{escape(g["descripcion"][idioma], quote=False)}</p>'
                         f'<small>{" · ".join(marcas)}</small></div></li>')
        return f'<ul class="logros">{"".join(items)}</ul>'

    filas = "".join(
        f'<tr><th>{nombre_tablero(k)}</th><td>{t["segundos"].format(n=int(v))} {t["porArreglo" if k == "6" else "porMedalla"]}</td></tr>'
        for k, v in datos["tiempo_contrarreloj"].items())
    origenes = textos["melodias"] # tablero-índice: origen de las que no tienen autor («Trad.»); lo demás sale del juego
    # tablero -> [título de la tabla, encabezado, [(nombre, momento o "", medalla)]]; el orden es el del panel
    con_melodia = {k: (t["tablero"].format(n=k), t["melodias"], [(nombre(m), modo(m["dia"]), m) for m in lista])
                   for k, lista in medallas.items()}
    con_melodia["6"] = (t["color"], t["melodias"], [(nombre(m), "", m) for m in datos["color"]])
    con_melodia["7"] = (t["contrarreloj"], [t["placa"], *t["melodias"][1:]],
                        [(nombre_tablero(m["indice"]), "", m) for m in datos["relojes"]])
    sin_autor = {f'{k}-{m["indice"]}' for k, (_, _, lista) in con_melodia.items() for _, _, m in lista if m["autor"] == "Trad."}
    assert sum(len(x[2]) for x in con_melodia.values()) == 79 and set(origenes) == sin_autor and all(origenes.values()), "melodias.json"

    def icono_melodia(clave, indice, etiqueta): # solo el icono: el nombre y el modo quedan al pasar el ratón y para lectores de pantalla
        columna = indice - 2 if clave == "7" else indice # placas_reloj.png empieza en el 2×2
        return f'<span class="icono-medalla t{clave}" style="--i:{columna}" role="img" aria-label="{etiqueta}" title="{etiqueta}"></span>'

    def titulo(obra): # el idioma, para que el navegador elija las formas japonesas o chinas de los ideogramas
        cjk = "ja" if re.search("[\u3040-\u30ff]", obra) else "zh-Hans" if re.search("[\u4e00-\u9fff]", obra) else ""
        return f'<span lang="{cjk}">{obra}</span>' if cjk else escape(obra, quote=False)

    melodias = []
    for clave, (encabezado, columnas, lista) in con_melodia.items():
        cuerpo = "".join(
            f'<tr><td>{icono_melodia(clave, m["indice"], f"{nom} · {cuando}" if cuando else nom)}</td><td>{titulo(m["obra"])}'
            f'<small>{escape(origenes.get(f"{clave}-{m["indice"]}", m["autor"]), quote=False)}</small></td>'
            f'<td>{int(round(m["segundos"])) // 60}:{int(round(m["segundos"])) % 60:02d}</td></tr>'
            for nom, cuando, m in lista)
        melodias.append(f'<h3>{encabezado}</h3>\n<table class="melodias"><thead><tr>'
                        + "".join(f"<th>{c}</th>" for c in columnas) + f"</tr></thead><tbody>{cuerpo}</tbody></table>")
    indice = "".join(f'<li><a class="tarjeta" href="{p}.html"><strong>{textos["paginas"][p][0]}</strong>'
                     f'<span>{textos["paginas"][p][2]}</span></a></li>' for p in PAGINAS_WIKI[1:])
    return {"indice": f'<ul class="indice">{indice}</ul>', "medallas": "\n".join(secciones), "medallas_color": lista_color,
            "melodias": "\n".join(melodias),
            "rebelde": f'<div class="rejilla-medallas">{rebelde}</div>',
            "materiales": f'<div class="rejilla-medallas">{materiales}</div>',
            "tapices": f'<div class="rejilla-tapices">{"".join(tapices)}</div>',
            "logros": logros(False), "logros_multi": logros(True),
            "tiempos": f"<table><tbody>{filas}</tbody></table>", "consejos": "<ul>" + "".join(
                f"<li>{escape(c, quote=False)}</li>" for c in datos["consejos"][idioma]) + "</ul>"}


def escribir(relativa, idioma, titulo, descripcion, cuerpo, guiones, estilos=()):
    """relativa es la carpeta/archivo dentro de rompecocos/, con {c} en el sitio del prefijo de idioma."""
    ruta = CARPETAS[idioma] + relativa
    carpeta = os.path.dirname(ruta)
    web = os.path.relpath(SITIO / "web", SITIO / carpeta) + "/"
    url = lambda i: "/rompecocos/" + (CARPETAS[i] + relativa).removesuffix("index.html")
    alternos = "\n".join(f'<link rel="alternate" hreflang="{h}" href="https://gamaerry.dev{url(i)}">'
                         for h, i in [(i, i) for i in IDIOMAS] + [("x-default", "es")])
    destino = SITIO / ruta
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(plantilla("plantillas/base.html").substitute(
        idioma=idioma, titulo=titulo, descripcion=escape(descripcion), ruta=url(idioma), web=web, alternos=alternos,
        estilos="".join(f'\n<link rel="stylesheet" href="{web}{e}">' for e in estilos),
        cuerpo=cuerpo.rstrip(), guiones="".join(f'\n<script src="{web}{g}"></script>' for g in guiones)))
    print("generado", destino.relative_to(SITIO.parent))


def enlace_idioma(relativa, idioma, etiqueta):
    otro = "en" if idioma == "es" else "es"
    aqui = SITIO / CARPETAS[idioma] / os.path.dirname(relativa)
    destino = os.path.relpath(SITIO / CARPETAS[otro] / relativa, aqui)
    if destino.endswith("index.html"):
        destino = destino.removesuffix("index.html") or "./"
    return f'<a class="idioma a-{otro}" href="{destino}" hreflang="{otro}" lang="{otro}" aria-label="{etiqueta}" title="{etiqueta}"></a>'


def main():
    datos = leer_json("datos.json")
    medallas = datos["medallas"]
    contrarrelojes = len(medallas) + 1  # una medalla por tablero superado en contrarreloj, Color sprint incluido
    total = sum(map(len, medallas.values())) + len(datos["color"]) + contrarrelojes
    cuentas = {"total_medallas": total, "total_tapices": len(datos["tapices"]), "total_logros": len(datos["logros"]),
               "total_consejos": len(datos["consejos"]["es"])}
    (SITIO / "web/diagramas.css").write_text(css_diagramas())
    for idioma in IDIOMAS:
        tablero = leer_json(f"textos/{idioma}/tablero.json")
        wiki = leer_json(f"textos/{idioma}/wiki.json")
        wiki["melodias"] = leer_json(f"textos/{idioma}/melodias.json")
        nombre = lambda m: m["nombre"][idioma]
        ui = {k: v for k, v in tablero.items() if k != "materiales"}
        datos_js = {
            "giros3": datos["giros"]["3"],
            "dia3": [m["dia"] for m in medallas["3"]],
            "nombres3": [nombre(m) for m in medallas["3"]],
            "patrones4": {i: medallas["4"][i]["patron"] for i in DEMOS},
            "tapicesMuestra": TAPICES_MUESTRA,
            "nombresTapiz": {t: wiki["tapices"][t] for t in TAPICES_MUESTRA},
            "materiales": tablero["materiales"],
            "textos": ui,
        }
        (SITIO / f"web/datos-tablero.{idioma}.js").write_text(
            "// Generado por herramientas/generar.py: no editar a mano.\nwindow.ROMPECOCOS = "
            + json.dumps(datos_js, ensure_ascii=False, separators=(",", ":")) + ";\n")

        def comunes(relativa):
            carpeta = SITIO / os.path.dirname(CARPETAS[idioma] + relativa)
            web = os.path.relpath(SITIO / "web", carpeta) + "/"
            return web, {"web": web, "raiz": web.removesuffix("web/"), "play": PLAY, **cuentas,
                         "idioma_enlace": enlace_idioma(relativa, idioma, wiki["t"]["otroIdioma"]),
                         **{f"foto_{n}": foto(web, idioma, n) for n in FOTOS[idioma]}}

        # portada
        web, valores = comunes("index.html")
        valores["demos"] = "\n".join(
            f'    <article class="solucion"><div data-demo="{i}"></div><h3>{nombre(medallas["4"][i])}</h3></article>'
            for i in DEMOS)
        escribir("index.html", idioma, PORTADAS[idioma]["titulo"], PORTADAS[idioma]["descripcion"],
                 plantilla(f"textos/{idioma}/portada.html").substitute(valores),
                 (f"datos-tablero.{idioma}.js", "tablero.js", "portada.js"))

        # wiki
        for pagina in PAGINAS_WIKI:
            relativa = f"wiki/{pagina}.html"
            web, valores = comunes(relativa)
            valores.update(piezas_wiki(datos, idioma, wiki, tablero, web))
            titulo, _, descripcion = wiki["paginas"][pagina]
            enlaces = "".join(
                f'<li><a href="{"./" if p == "index" else p + ".html"}"{" aria-current=\"page\"" if p == pagina else ""}>{wiki["paginas"][p][1]}</a></li>'
                for p in PAGINAS_WIKI)
            # en la portada el encabezado es solo «Wiki»; el <title> conserva el nombre completo
            encabezado = "Wiki" if pagina == "index" else titulo
            marco = {**valores, **wiki["t"], "secciones_wiki": enlaces, "titulo_pagina": encabezado,
                     "inicio_juego": "../", "ancla": "#en" if idioma == "en" else "",
                     "portafolio": CARPETAS[idioma],
                     "cuerpo_pagina": plantilla(f"textos/{idioma}/wiki/{pagina}.html").substitute(valores).rstrip()}
            escribir(relativa, idioma, titulo if pagina == "index" else wiki["t"]["titulo"].format(pagina=titulo), descripcion,
                     plantilla("plantillas/wiki.html").substitute(marco), (), ("diagramas.css",))


if __name__ == "__main__":
    main()
