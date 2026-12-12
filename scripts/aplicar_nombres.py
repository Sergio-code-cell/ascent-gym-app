import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
ejercicios = json.load(open(DATA / "ejercicios.json"))

nombres = {}
repetidos = []
for linea in open(DATA / "nombres_es.txt", encoding="utf-8"):
    linea = linea.strip()
    if not linea:
        continue
    id_, nombre = linea.split("|", 1)
    if id_ in nombres:
        repetidos.append(id_)
    nombres[id_] = nombre

ids = {e["id"] for e in ejercicios}
faltan = sorted(ids - set(nombres))
sobran = sorted(set(nombres) - ids)

print("Ejercicios:", len(ejercicios))
print("Nombres leídos:", len(nombres))
print("Ids repetidos:", repetidos or "ninguno")
print("Ids sin nombre:", faltan or "ninguno")
print("Ids que sobran:", sobran or "ninguno")

if repetidos or faltan or sobran:
    print("No se ha escrito nada. Corrige lo anterior y repite.")
else:
    for e in ejercicios:
        e["name"] = nombres[e["id"]]
    json.dump(ejercicios, open(DATA / "ejercicios.json", "w"), ensure_ascii=False, indent=2)
    print("Listo: ejercicios.json actualizado con los nombres en español.")
