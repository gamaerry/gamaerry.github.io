#!/usr/bin/env python3
"""Copia y convierte las imágenes del juego a rompecocos/web/. El pixel art va a su tamaño
nativo (lo amplía el CSS); las capturas se reducen a WebP. Necesita Pillow."""
import json, os, shutil
from pathlib import Path
from PIL import Image

AQUI = Path(__file__).resolve().parent
JUEGO = Path(os.environ.get("JUEGO", Path.home() / "Projects/Rompecocos"))
ARTE = Path(os.environ.get("ARTE", Path.home() / "Projects/art"))
WEB = AQUI.parent / "rompecocos/web"
IMG = JUEGO / "assets/imagenes"
datos = json.loads((AQUI / "datos.json").read_text())

MATERIALES = ["", "bronce", "plata", "oro", "b2", "c2", "obsidiana", "marmol"]
MARCOS = ["", "bronce", "plata", "oro", "platino", "platino", "obsidiana", "marmol"]
TAPICES_MUESTRA = ["sol", "luna", "mandala", "ola_kanagawa", "animales", "tetrominos", "colmena", "circuito"]
CAPTURAS = ["espiral3", "dia4", "noche4", "panel4", "color", "contrarreloj", "multijugador",
            "obsidiana", "personalizacion"]


def copiar(origen, destino):
    destino = WEB / destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(origen, destino)


def guardar(imagen, destino, **opciones):
    destino = WEB / destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    imagen.save(destino, **opciones)


# fichas, marcos y controles
for n in range(1, 25):
    copiar(IMG / f"fichas/dia/{n}.png", f"img/fichas/0/dia/{n}.png")
    copiar(IMG / f"fichas/noche/{n}_noche.png", f"img/fichas/0/noche/{n}.png")
for lado, nombre in ((2, "marco_relleno_2"), (3, "marco_relleno"), (4, "marco_relleno_4"), (5, "marco_relleno_5")):
    copiar(IMG / f"{nombre}.png", f"img/marco_{lado}.png")
for estado in ("normal", "hover", "pressed"):
    copiar(IMG / f"botones/menu/boton_dianoche_{estado}.png", f"img/dianoche_{estado}.png")
for nombre in ("girar_normal", "girar_pressed", "girar_noche_normal", "girar_noche_pressed"):
    copiar(IMG / f"botones/menu/{nombre}.png", f"img/{nombre}.png")
copiar(IMG / "marco_unificha_chico.png", "img/interruptor.png")
# fichas-boton del tablero de ajustes de Config, para la wiki
for nombre in ("foco", "crono", "daltonismo", "vibracion", "inversiones", "movimientos", "animacion", "escala"):
    copiar(IMG / f"{nombre}.png", f"img/ajustes/{nombre}.png")
    copiar(IMG / f"{nombre}_noche.png", f"img/ajustes/{nombre}_noche.png")
# la ficha del interruptor: la de semilla con la cara lisa
for origen, destino in (("semilla_chico", "interruptor_ficha"), ("semilla_chico_noche", "interruptor_ficha_noche")):
    ficha = Image.open(IMG / f"{origen}.png").convert("RGBA")
    interior = (4, 4, 18, 18)
    ficha.paste(ficha.getpixel(interior[:2]), interior)
    guardar(ficha, f"img/{destino}.png")
for nombre in ("pizarra", "verde", "consejo", "semilla"):
    copiar(IMG / f"franjas/franja_{nombre}.png", f"img/franja_{nombre}.png")
for nombre in ("medallas_2", "medallas_3", "medallas_4", "medallas_5", "medallas_color", "placas_reloj"):
    copiar(IMG / f"botones/medallas/{nombre}.png", f"img/{nombre}.png")
copiar(IMG / "fondo.png", "img/fondo_dia.png")
copiar(IMG / "fondo_noche.png", "img/fondo_noche.png")

# wiki: todos los tapices del 3x3 con sus tonos de siempre, iconos de logros y fichas de idioma
for tapiz in datos["tapices"]:
    # la wiki usa el dibujo de 3×3 salvo Snake de Nokia, que se muestra en su versión de 4×4
    tamano = "4x4" if tapiz == "snake_nokia" else "3x3"
    copiar(IMG / f"personalizacion/tapices/{tamano}/{tapiz}.png", f"img/tapices/todos/{tapiz}.png")
# «mesa» cambia de dibujo según el tamaño del tablero: la wiki lo muestra en cada uno
for n in (2, 3, 4, 5):
    copiar(IMG / f"personalizacion/tapices/{n}x{n}/mesa.png", f"img/tapices/todos/mesa_{n}x{n}.png")
for logro in datos["logros"]:
    copiar(ARTE / f"new-art/out/logros-v2/icono-{logro['id']}.png", f"img/logros/{logro['id']}.png")
for idioma in ("es", "en"):
    copiar(IMG / f"idiomas/{idioma}.png", f"img/idioma_{idioma}.png")
    copiar(IMG / f"idiomas/{idioma}_noche.png", f"img/idioma_{idioma}_noche.png")

# materiales del 3x3 (galería de personalización)
for m, carpeta in enumerate(MATERIALES):
    if not carpeta:
        continue
    for modo in ("dia", "noche"):
        real = "dia" if carpeta == "obsidiana" else modo
        for n in range(1, 9):
            copiar(IMG / f"personalizacion/fichas/{carpeta}/{real}/{n}.png", f"img/fichas/{m}/{modo}/{n}.png")
        variante = {"obsidiana": "lascas", "marmol": modo}.get(carpeta, "liso")
        copiar(IMG / f"personalizacion/marcos/{MARCOS[m]}_{variante}_3.png", f"img/marcos/{m}_{modo}.png")

# tapices: el juego los recolorea con un shader de dos tonos (tapiz.gdshader); aquí se hornean
juegos_de_tonos = {f"{m}_{modo}": datos["tonos_tapiz"][m] for m in range(7) for modo in ("dia", "noche")}
juegos_de_tonos["7_dia"], juegos_de_tonos["7_noche"] = datos["tonos_marmol"]
for tapiz in TAPICES_MUESTRA:
    capa = Image.open(IMG / f"personalizacion/tapices/3x3/{tapiz}.png").convert("RGBA")
    ancho, alto = capa.size
    for clave, tonos in juegos_de_tonos.items():
        uno, dos = (tuple(int(t[i:i + 2], 16) for i in (1, 3, 5)) for t in tonos)
        salida = capa.copy()
        px = salida.load()
        for y in range(alto):
            for x in range(ancho):
                r, _, _, a = px[x, y]
                if min(x, ancho - 1 - x) + min(y, alto - 1 - y) < 2.5:  # esquinas del interior del marco
                    a = 0
                px[x, y] = (*(dos if r / 255 > 0.25 else uno), a)
        guardar(salida, f"img/tapices/{tapiz}_{clave}.png", optimize=True)

# logo, tarjeta para compartir y capturas
publicacion = ARTE / "publicacion-play/1.3.0/pc"
logo = Image.open(publicacion / "logo-pc-600x400.png").convert("RGBA")
logo = logo.crop(logo.getbbox())
guardar(logo, "img/logo.png", optimize=True)
# solo las letras (la franja de abajo del logo), a su pixel nativo: el logo las amplía 10 veces
letras = logo.crop((0, 291, logo.width, logo.height))
letras = letras.crop(letras.getbbox())
guardar(letras.resize((letras.width // 10, letras.height // 10), Image.NEAREST), "img/letras.png", optimize=True)
# el icono vigente (el publicado en Play), para el sitio y las pestañas
shutil.copyfile(IMG / "icon.png", AQUI.parent / "rompecocos/icono.png")
copiar(publicacion / "vista-tarjeta.png", "img/tarjeta.png")
# el icono sin fondo (la capa de frente del icono adaptable), para cabeceras y portafolio
frente = Image.open(IMG / "icono/frente_540.png").convert("RGBA")
frente = frente.crop(frente.getbbox())  # viene ampliado 3 veces
guardar(frente.resize((frente.width // 3, frente.height // 3), Image.NEAREST), "img/trofeo.png", optimize=True)
for idioma in ("es", "en"):
    for nombre in CAPTURAS:
        foto = Image.open(ARTE / f"capturas/1.3.4/crudas/phone/{idioma}/{nombre}.png").convert("RGB")
        for ancho in (640, 1280):
            chica = foto.resize((ancho, round(foto.height * ancho / foto.width)), Image.LANCZOS)
            guardar(chica, f"img/capturas/{idioma}/{nombre}-{ancho}.webp", quality=82, method=6)

print("recursos listos:", sum(f.stat().st_size for f in WEB.rglob("*") if f.is_file()) // 1024, "KiB en", WEB)
