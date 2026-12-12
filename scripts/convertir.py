import json
from pathlib import Path
from diccionario import EQUIPAMIENTO, PARTE_CUERPO, MUSCULO

ORIGEN = Path("/home/sergio/exercises-dataset/data/exercises.json")
SALIDA = Path(__file__).resolve().parent.parent / "data"
SALIDA.mkdir(exist_ok=True)

faltan = set()

def tr(dic, valor):
    if valor not in dic:
        faltan.add(valor)
        return valor
    return dic[valor]

ejercicios = []
for e in json.load(open(ORIGEN)):
    ejercicios.append({
        "id": e["id"],
        "nameEn": e["name"],
        "name": e["name"],  # se sustituirá por la traducción
        "bodyPart": tr(PARTE_CUERPO, e["body_part"]),
        "target": tr(MUSCULO, e["target"]),
        "secondaryMuscles": [tr(MUSCULO, m) for m in e["secondary_muscles"]],
        "equipment": tr(EQUIPAMIENTO, e["equipment"]),
        "steps": e["instruction_steps"]["es"],
        "image": e["image"],
        "gif": e["gif_url"],
    })

json.dump(ejercicios, open(SALIDA / "ejercicios.json", "w"), ensure_ascii=False, indent=2)

with open(SALIDA / "nombres_en.txt", "w") as f:
    for e in ejercicios:
        f.write(f'{e["id"]}|{e["nameEn"]}\n')

print("Ejercicios convertidos:", len(ejercicios))
print("Valores sin traducir:", sorted(faltan) or "ninguno")