#!/bin/bash
# Regenera herramientas/volcado.json con Godot sobre una copia aislada del juego: no escribe en su repo.
set -e
AQUI=$(cd "$(dirname "$0")" && pwd)
JUEGO=${JUEGO:-$HOME/Projects/Rompecocos}
D=$HOME/.cache/rompecocos-web/proyecto
mkdir -p "$D"
rsync -a --delete --exclude=builds --exclude=android --exclude=pruebas --exclude=.git --exclude=servidor "$JUEGO/" "$D/"
sed -i 's/^config\/name="Rompecocos"/config\/name="RompecocosWeb"/' "$D/project.godot"
cp "$AQUI/volcar_patrones.gd" "$D/"
timeout 300 godot --headless --path "$D" --import > "$D/../importar.log" 2>&1 || true
timeout 120 godot --headless --path "$D" -s volcar_patrones.gd -- "$AQUI/volcado.json"
