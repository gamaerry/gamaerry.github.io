#!/usr/bin/env python3
"""Lee las constantes del código de Rompecocos y escribe datos.json. No escribe en el repo del juego.

    herramientas/extraer.py            # usa ~/Projects/Rompecocos (o la variable JUEGO)

Los patrones girados y su paridad se comparan con volcado.json, que sale del propio juego (volcar.sh).
"""
import ast, json, os, re, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
JUEGO = Path(os.environ.get("JUEGO", Path.home() / "Projects/Rompecocos"))
CLAVE_COLOR = 6


def leer(ruta):
    return (JUEGO / ruta).read_text(encoding="utf-8")


def sin_comentarios(texto):
    salida, i, cadena = [], 0, None
    while i < len(texto):
        c = texto[i]
        if cadena:
            salida.append(c)
            if c == "\\":
                salida.append(texto[i + 1])
                i += 1
            elif c == cadena:
                cadena = None
        elif c in "\"'":
            cadena = c
            salida.append(c)
        elif c == "#":
            while i < len(texto) and texto[i] != "\n":
                i += 1
            continue
        else:
            salida.append(c)
        i += 1
    return "".join(salida)


def constante(ruta, nombre, cambios=()):
    """El literal asignado a `const NOMBRE` (o `static var`) como objeto de Python."""
    texto = sin_comentarios(leer(ruta))
    m = re.search(r"(?:const|static var)\s+%s\b[^=\n]*=\s*" % re.escape(nombre), texto)
    if not m:
        sys.exit(f"{ruta}: no está {nombre}")
    inicio = m.end()
    nivel, cadena, i = 0, None, inicio
    while i < len(texto):
        c = texto[i]
        if cadena:
            if c == "\\":
                i += 1
            elif c == cadena:
                cadena = None
        elif c == '"':
            cadena = c
        elif c in "[{(":
            nivel += 1
        elif c in "]})":
            nivel -= 1
            if nivel == 0:
                break
        i += 1
    literal = texto[inicio:i + 1]
    for patron, nuevo in (*cambios, (r'Color\("(#\w+)"\)', r'"\1"'), (r"(?:Global\.)?CLAVE_COLOR", str(CLAVE_COLOR)),
                          (r"\btrue\b", "True"), (r"\bfalse\b", "False")):
        literal = re.sub(patron, nuevo, literal)
    return ast.literal_eval(literal.replace("\t", " "))


def constante_numero(ruta, nombre):
    return int(re.search(r"const %s\b[^=\n]*=\s*(\d+)" % nombre, leer(ruta)).group(1))


def traducciones(idioma):
    """msgid -> msgstr de un .po (con msgid de varias líneas y plurales como lista)."""
    tabla, entrada, campo = {}, {}, None

    def cerrar():
        if entrada.get("msgid"):
            plural = [v for k, v in sorted(entrada.items()) if k.startswith("msgstr[")]
            tabla[entrada["msgid"]] = plural or entrada.get("msgstr", "")
        entrada.clear()

    for linea in leer(f"recursos/idiomas/{idioma}.po").splitlines() + [""]:
        m = re.match(r'(msgctxt|msgid_plural|msgid|msgstr(?:\[\d\])?)\s+(".*")$', linea)
        if m:
            campo = m.group(1)
            entrada[campo] = ast.literal_eval(m.group(2))
        elif linea.startswith('"') and campo:
            entrada[campo] += ast.literal_eval(linea)
        elif not linea.strip():
            cerrar()
            campo = None
    return tabla


def logros():
    """Los logros de Play, leídos del script que los publica. No se importa ni se ejecuta: al correr
    borra y rehace su carpeta de salida."""
    arbol = ast.parse(leer("publicar/generar_zip.py"))
    listas = {n.targets[0].id: ast.literal_eval(n.value) for n in arbol.body
              if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") in ("LOGROS", "MULTIJUGADOR")
              and isinstance(n.value, ast.List)}
    assert [len(listas["LOGROS"]), len(listas["MULTIJUGADOR"])] == [13, 8], "logros"
    return [{"id": i, "nombre": {"es": es, "en": en}, "descripcion": {"es": des, "en": den},
             "secreto": estado == "Hidden", "puntos": puntos, "pasos": pasos, "multijugador": grupo == "MULTIJUGADOR"}
            for grupo in ("LOGROS", "MULTIJUGADOR")
            for i, en, den, es, des, estado, puntos, pasos in listas[grupo]]


def girar(tablero, n):
    return [tablero[(n - 1 - c) * n + f] for f in range(n) for c in range(n)]


def patrones_por_giro(patrones, gemelo, dimension, pares=(), giros_pares=()):
    """Igual que Nivel._get_patrones: [giro][medalla]. En los giros_pares se intercambian los pares de ordenados
    diagonales (izquierda/derecha es la direccion real en que se recorre cada diagonal)."""
    actuales, giros = patrones, []
    for r in range(4):
        if dimension == 2 and r:
            giros.append([[] for _ in patrones])
            continue
        if r % 2 == 0:
            giros.append(actuales)
        else:
            nuevos = [None] * len(actuales)
            for i, p in enumerate(actuales):
                nuevos[gemelo[i]] = p
            giros.append(nuevos)
        if r in giros_pares and len(actuales) > 21:
            lista = list(giros[r])
            for a, b in pares:
                lista[a], lista[b] = lista[b], lista[a]
            giros[r] = lista
        actuales = [girar(p, dimension) if p else p for p in actuales]
    return giros


def es_de_dia(tablero, dimension):
    fichas = [f for f in tablero if f]
    n = sum(a > b for i, a in enumerate(fichas) for b in fichas[i + 1:])
    if dimension % 2 == 0:
        n += dimension - 1 - tablero.index(0) // dimension
    return n % 2 == 0


def main():
    nivel, glob = "escenas/nivel/nivel.gd", "scripts/globales.gd"
    texto = "escenas/escena_principal/contenedor_texto.gd"
    pers = "scripts/personalizacion.gd"
    patrones = constante(nivel, "LOGROS_POR_DIMENSION")
    gemelo = constante(nivel, "_GEMELO_VISUAL_GIRO_IMPAR")
    pares = constante(nivel, "_PARES_ORDENADOS_DIAGONALES")
    giros_pares = constante(nivel, "_GIROS_CON_PARES_INTERCAMBIADOS")
    orden = constante(glob, "ORDEN_LOGROS")
    por_dimension = constante(glob, "MEDALLAS_POR_DIMENSION")
    nombres = constante(texto, "NOMBRES_MEDALLAS")
    en = traducciones("en")

    medallas = {}
    for d in (2, 3, 4, 5):
        total = len(patrones[d])
        indices = por_dimension.get(d, list(range(total)))
        medallas[d] = [{"indice": i, "patron": patrones[d][i], "dia": orden[d][i],
                        "nombre": {"es": nombres[i], "en": en[nombres[i]]}} for i in indices]
    medallas_color = constante(glob, "ORDEN_LOGROS")[CLAVE_COLOR]
    total = sum(map(len, medallas.values())) + len(medallas_color)
    assert [len(medallas[d]) for d in (2, 3, 4, 5)] + [len(medallas_color)] == [2, 12, 24, 24, 12], "medallas"
    assert total == 74

    giros = {d: patrones_por_giro(patrones[d], gemelo, d, pares, giros_pares) for d in (2, 3, 4, 5)}
    volcado = json.loads((AQUI / "volcado.json").read_text())
    for d in (2, 3, 4, 5):
        for r in range(4):
            mio = [(i, p, es_de_dia(p, d)) for i, p in enumerate(giros[d][r]) if p]
            juego = [(int(x["medalla"]), [int(f) for f in x["patron"]], x["dia"]) for x in volcado[str(d)][r]]
            assert mio == juego, f"no coincide con el juego: {d}x{d}, giro {r} (¿falta correr volcar.sh?)"

    plural = constante(texto, "_NOMBRE_MEDALLA_COLOR")
    color = []
    for i in range(len(medallas_color) if len(medallas_color) == 12 else 12):
        n = 2 << i
        color.append({"indice": i, "nombre": {"es": plural[1] % n, "en": en[plural[0]][1] % n}})
    relojes = [{"indice": k} for k in (2, 3, 4, 5, CLAVE_COLOR)]
    # las de Color sprint (6) y las placas de contrarreloj (7, con la clave de su tablero como índice)
    con_melodia = {**medallas, CLAVE_COLOR: color, 7: relojes}
    for clave, textos in constante("scripts/melodias.gd", "REPRODUCTOR").items(): # «segundos por negra|notas»
        assert set(textos) == {m["indice"] for m in con_melodia[clave]}, f"melodías de {clave}"
        for m in con_melodia[clave]:
            negra, notas = textos[m["indice"]].split("|")
            m["segundos"] = round(sum(float(n.split(":")[-1]) for n in notas.split()) * float(negra), 1)
    for clave, textos in constante("scripts/melodias.gd", "OBRAS").items(): # «Título — Autor», en su idioma y escritura
        for m in con_melodia[clave]:
            m["obra"], m["autor"] = textos[m["indice"]].split(" — ")

    tapices = constante(pers, "TAPICES")
    assert len(tapices) == 33, "tapices"
    cambios_tono = ((r"Materiales\.CLASICO", "0"), (r"Materiales\.BRONCE", "1"), (r"Materiales\.PLATA", "2"),
                    (r"Materiales\.ORO", "3"), (r"Materiales\.B2", "4"), (r"Materiales\.C2", "5"),
                    (r"Materiales\.OBSIDIANA", "6"))
    tonos = constante(pers, "_TONOS_TAPIZ", cambios_tono)
    marmol = constante(pers, "_TONOS_TAPIZ_MARMOL")

    consejos = list(dict.fromkeys(constante(texto, "CONSEJOS")))
    ganados = constante(pers, "_TAPICES_GANADOS", ((r"Global\.CLAVE_COLOR", str(CLAVE_COLOR)),))
    cada, de_color = constante_numero(pers, "MEDALLAS_POR_TAPIZ"), constante(pers, "MEDALLAS_TAPIZ_COLOR")
    requisitos = {t: [int(clave), de_color[i] if int(clave) == CLAVE_COLOR else (i + 1) * cada]
                  for clave, lista in ganados.items() for i, t in enumerate(lista)}
    assert len(requisitos) == 25, "tapices que se ganan"

    datos = {"medallas": medallas, "color": color, "relojes": relojes, "logros": logros(), "requisitos_tapiz": requisitos,
             "consejos": {"es": consejos, "en": [en[c] for c in consejos]},
             "tiempo_contrarreloj": constante(glob, "TIEMPO_CONTRARRELOJ", ((r"\bCLAVE_COLOR\b", "6"),)),
             "giros": giros, "tapices": tapices,
             "tonos_tapiz": [tonos[i] for i in range(7)], "tonos_marmol": marmol}
    (AQUI / "datos.json").write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"datos.json: {total} medallas, {len(tapices)} tapices, {len(datos['logros'])} logros, "
          f"{len(consejos)} consejos; patrones iguales a los del juego")


if __name__ == "__main__":
    main()
