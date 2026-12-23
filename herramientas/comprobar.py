#!/usr/bin/env python3
"""Revisa que los enlaces, anclas e imágenes locales de las páginas existan."""
import re, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

RAIZ = Path(__file__).resolve().parent.parent


class Pagina(HTMLParser):
    def __init__(self, ruta):
        super().__init__()
        self.ids, self.enlaces = set(), []
        self.feed(ruta.read_text())

    def handle_starttag(self, etiqueta, atributos):
        a = dict(atributos)
        if "id" in a:
            self.ids.add(a["id"])
        if etiqueta == "link" and a.get("rel") in ("canonical", "alternate"):
            self.enlaces.append(a["href"].replace("https://gamaerry.dev", ""))
            return
        for clave in ("href", "src"):
            if a.get(clave):
                self.enlaces.append(a[clave])
        for parte in (a.get("srcset") or "").split(","):
            if parte.strip():
                self.enlaces.append(parte.split()[0])
        self.enlaces += re.findall(r"url\(([^)]+)\)", a.get("style") or "")


paginas = {p.resolve(): Pagina(p) for p in [RAIZ / "index.html", RAIZ / "en/index.html", *RAIZ.glob("rompecocos/**/*.html")]}
fallos = []
for ruta, pagina in paginas.items():
    for enlace in pagina.enlaces:
        if re.match(r"(https?|mailto):|data:", enlace):
            continue
        camino, _, ancla = enlace.partition("#")
        camino = unquote(camino.split("?")[0])
        if camino.startswith("/"):
            destino = RAIZ / camino.lstrip("/")
        else:
            destino = ruta.parent / camino if camino else ruta
        if destino.is_dir():
            destino = destino / "index.html"
        destino = destino.resolve()
        if not destino.exists():
            fallos.append(f"{ruta.relative_to(RAIZ)}: no existe {enlace}")
        elif ancla and destino in paginas and ancla not in paginas[destino].ids:
            fallos.append(f"{ruta.relative_to(RAIZ)}: falta el ancla {enlace}")
# lo que piden las hojas de estilo
for hoja in RAIZ.glob("**/*.css"):
    for enlace in re.findall(r"url\([\"']?([^)\"']+)", hoja.read_text()):
        if not enlace.startswith(("http", "data:", "/")) and not (hoja.parent / enlace).exists():
            fallos.append(f"{hoja.relative_to(RAIZ)}: no existe {enlace}")
print("\n".join(fallos) or f"{len(paginas)} páginas sin enlaces rotos")
sys.exit(bool(fallos))
