# Se ejecuta con Godot sin ventana sobre una COPIA del juego (ver volcar.sh). Vuelca, tal como los
# calcula el juego, los patrones de cada giro, su paridad y las medallas de cada modo.
extends SceneTree

func _init() -> void:
	var salida: Dictionary = {}
	for dimension in [2, 3, 4, 5]:
		var giros: Array = []
		for r in 4:
			var lista: Array = []
			var patrones: Array = Nivel._get_patrones(dimension, r)
			for medalla in patrones.size():
				if patrones[medalla].is_empty():
					continue
				var fichas: Array[int] = []
				for f in patrones[medalla]:
					if f != 0:
						fichas.append(int(f))
				var par: bool = Global._contar_inversiones(fichas) % 2 == 0
				if dimension % 2 == 0: # en lados pares tambien cuenta la fila del hueco, desde abajo
					var fila: int = dimension - 1 - patrones[medalla].find(0) / dimension
					par = (Global._contar_inversiones(fichas) + fila) % 2 == 0
				lista.append({"medalla": medalla, "patron": patrones[medalla], "dia": par,
						"dia_medalla": Global.ORDEN_LOGROS[dimension][medalla]})
			giros.append(lista)
		salida[str(dimension)] = giros
	var archivo := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.WRITE)
	archivo.store_string(JSON.stringify(salida))
	archivo.close()
	quit()
