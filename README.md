# gamaerry.github.io

Portafolio personal, publicado con GitHub Pages en <https://gamaerry.dev/> (antes <https://gamaerry.github.io/>, que ahora redirige ahí).

- `index.html` y `en/index.html`: portafolio y CV, en español e inglés. Se escriben a mano: **todo cambio va en los dos archivos**. Sus capturas y la imagen para compartir (`portada.png` y `portada-en.png`) están en `res/`.
- `rompecocos/`: página oficial y wiki del juego (español en la raíz, inglés en `en/`), su política de privacidad (`rompecocos/privacidad.html`) y sus términos de servicio (`rompecocos/terminos.html`), enlazados desde Google Play y Google Auth Platform.
- `checkmind/`: Checkmind AI, partidas de ajedrez entre modelos de IA narradas por dos comentaristas. **Generada**: no se edita aquí; sale de `casting/ver.py export` en `arena-narrator`. Partidas de Kaggle Game Arena, CC BY 4.0.
- `googleefb2f4fbfbb5024e.html`: archivo de verificación de Google Search Console. **No borrar**: si desaparece, Google retira la verificación del sitio.

- `CNAME`: dominio propio de GitHub Pages. El DNS de `gamaerry.dev` está en Cloudflare (registros A/AAAA de GitHub Pages y `www` → `gamaerry.github.io`, sin proxy).

- `herramientas/`: genera la página y la wiki de Rompecocos.

Sin build en GitHub Pages: HTML, CSS y JavaScript estáticos, ya generados. `.nojekyll` evita que GitHub Pages pase los archivos por Jekyll.

## Regenerar la página de Rompecocos

No edites los HTML de `rompecocos/` generados (lo dicen en su primera línea), salvo `privacidad.html` y `terminos.html`, que se escriben a mano. Los textos están en `herramientas/textos/<idioma>/`.

```sh
python3 -B herramientas/generar.py     # solo textos o plantillas
python3 -B herramientas/comprobar.py   # enlaces, anclas e imágenes
```

Si cambió el juego (necesita `~/Projects/Rompecocos`, `~/Projects/art` y Pillow; ninguno se modifica):

```sh
python3 -B herramientas/extraer.py     # datos.json desde el código del juego
python3 -B herramientas/recursos.py    # imágenes y capturas
python3 -B herramientas/generar.py
```

`herramientas/volcar.sh` rehace `volcado.json` con Godot sobre una copia del proyecto; hace falta si cambian los patrones o sus giros.

Para verla en local: `python3 -m http.server 8765 --bind 127.0.0.1` y abrir <http://127.0.0.1:8765/rompecocos/>.
