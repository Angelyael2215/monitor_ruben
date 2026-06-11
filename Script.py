import os
import json
from pymongo import MongoClient
from pymongo.errors import PyMongoError

# Configuración de MongoDB
MONGO_HOST = 'localhost'
MONGO_PORT = 27017
MONGO_USER = 'superusuario'
MONGO_PASS = 'password123'
MONGO_AUTH_DB = 'admin'
MONGO_DB_NAME = 'snapchat_db'

# Ruta donde están los JSONs
RUTA_JSONS = "C:\Users\temac\OneDrive\Desktop\JSONSDBSnapchat - JSON/snapchat_stats"  # ← Cambia esta ruta

# Conexión a MongoDB
client = MongoClient(
    host=MONGO_HOST,
    port=MONGO_PORT,
    username=MONGO_USER,
    password=MONGO_PASS,
    authSource=MONGO_AUTH_DB
)
db = client[MONGO_DB_NAME]

# Nombre fijo para la colección de destino
coleccion_destino = 'snapchat_stats'

# Recorrer todos los archivos JSON
for nombre_archivo in os.listdir(RUTA_JSONS):
    if nombre_archivo.endswith(".json"):
        ruta_completa = os.path.join(RUTA_JSONS, nombre_archivo)
        try:
            with open(ruta_completa, "r", encoding="utf-8") as f:
                contenido = f.read().strip()
                documentos = json.loads(contenido)

                if not isinstance(documentos, list):
                    raise ValueError("El contenido del archivo no es una lista de documentos JSON.")

            db[coleccion_destino].insert_many(documentos)
            print(f"[✔] Insertados {len(documentos)} documentos en '{coleccion_destino}'")

        except (json.JSONDecodeError, PyMongoError, FileNotFoundError, ValueError) as e:
            print(f"[!] Error al procesar {nombre_archivo}: {e}")