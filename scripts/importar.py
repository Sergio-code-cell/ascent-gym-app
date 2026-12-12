import json, sys, time, threading, urllib.request, urllib.error
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

RAIZ = Path(__file__).resolve().parent.parent
DATASET = Path("/home/sergio/exercises-dataset")
DATA = RAIZ / "data"
LOG = DATA / "subidos.txt"

cfg = {}
for linea in open(RAIZ / "scripts" / ".env.scripts"):
    linea = linea.strip()
    if linea and not linea.startswith("#") and "=" in linea:
        k, v = linea.split("=", 1)
        cfg[k.strip()] = v.strip().strip('"').strip("'")
URL = cfg["SUPABASE_URL"].rstrip("/")
KEY = cfg["SUPABASE_SECRET_KEY"]
URL_PUBLICA = f"{URL}/storage/v1/object/public/ejercicios/"
TIPOS = {".gif": "image/gif", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}


def peticion(metodo, ruta, datos, cabeceras):
    h = {"apikey": KEY}
    if KEY.startswith("eyJ"):
        h["Authorization"] = "Bearer " + KEY
    h.update(cabeceras)
    ultimo = ""
    for intento in range(4):
        try:
            req = urllib.request.Request(URL + ruta, data=datos, method=metodo, headers=h)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.status
        except urllib.error.HTTPError as err:
            ultimo = f"HTTP {err.code}: {err.read().decode(errors='ignore')}"
            if err.code < 500 and err.code != 429:
                break
        except Exception as err:
            ultimo = str(err)
        time.sleep(2 * (intento + 1))
    raise RuntimeError(ultimo)


lock = threading.Lock()
hechos = set(LOG.read_text().split()) if LOG.exists() else set()


def subir(origen, destino):
    if destino in hechos:
        return
    tipo = TIPOS[Path(origen).suffix.lower()]
    peticion("POST", f"/storage/v1/object/ejercicios/{destino}",
             Path(origen).read_bytes(), {"Content-Type": tipo, "x-upsert": "true"})
    with lock:
        hechos.add(destino)
        with open(LOG, "a") as f:
            f.write(destino + "\n")


def destinos(e):
    return (f"gifs/{e['id']}{Path(e['gif']).suffix}",
            f"miniaturas/{e['id']}{Path(e['image']).suffix}")


def procesar(e):
    try:
        gif_dest, img_dest = destinos(e)
        subir(DATASET / e["gif"], gif_dest)
        subir(DATASET / e["image"], img_dest)
        return e, None
    except Exception as err:
        return e, str(err)


ejercicios = json.load(open(DATA / "ejercicios.json"))
if len(sys.argv) > 1:
    ejercicios = ejercicios[:int(sys.argv[1])]
print("Ejercicios a procesar:", len(ejercicios))

correctos, errores = [], []
with ThreadPoolExecutor(8) as pool:
    for i, (e, err) in enumerate(pool.map(procesar, ejercicios), 1):
        if err:
            errores.append((e["id"], err))
        else:
            correctos.append(e)
        if i % 100 == 0:
            print(f"  archivos subidos: {i}/{len(ejercicios)}")

filas = []
for e in correctos:
    gif_dest, img_dest = destinos(e)
    filas.append({
        "external_id": e["id"],
        "nombre": e["name"],
        "nombre_en": e["nameEn"],
        "musculo_principal": e["target"],
        "musculos_secundarios": e["secondaryMuscles"],
        "equipamiento": e["equipment"],
        "parte_cuerpo": e["bodyPart"],
        "pasos": e["steps"],
        "gif_url": URL_PUBLICA + gif_dest,
        "imagen_url": URL_PUBLICA + img_dest,
    })

insertados = 0
for i in range(0, len(filas), 100):
    lote = filas[i:i + 100]
    try:
        peticion("POST", "/rest/v1/exercises?on_conflict=external_id",
                 json.dumps(lote).encode("utf-8"),
                 {"Content-Type": "application/json",
                  "Prefer": "resolution=merge-duplicates,return=minimal"})
        insertados += len(lote)
    except Exception as err:
        errores.append((f"lote {i}", str(err)))

print("Ejercicios cargados en la tabla:", insertados)
print("Errores:", len(errores))
for id_, err in errores[:10]:
    print(" ", id_, err[:300])
if filas:
    print("GIF de ejemplo:", filas[0]["gif_url"])
