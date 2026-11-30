"""Prepara observaciones privadas para revisión local con la plantilla de #55."""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import sys
from datetime import datetime
from decimal import Decimal
from itertools import combinations
from pathlib import Path
from tempfile import TemporaryDirectory

PLANTILLA = Path(__file__).resolve().parents[2] / "datos/pruebas-campo/plantilla-economica.json"
MEDIDAS = ("km", "odometroInicial", "odometroFinal", "marchaMin", "resolucionKm")
AUXILIARES = ("fecha", "horaTableroInicio", "horaTableroFin", "horaLocalAproxInicio",
              "horaLocalAproxFin", "transcurridoMin", "tripInicio", "tripFin")
CLASES = {"MEDIDO", "COMPROBADO", "DECLARADO"}


def leer_json(ruta):
    return json.loads(ruta.read_text(encoding="utf-8-sig"))


def numero(texto):
    if not re.fullmatch(r"\d+(?:[.,]\d+)?", texto):
        raise ValueError("Número ambiguo")
    return Decimal(texto.replace(",", "."))


def fecha(texto):
    for formato in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(texto, formato).date().isoformat()
        except ValueError:
            pass
    raise ValueError("Fecha ambigua")


def archivo_privado(raiz, nombre):
    ruta = (raiz / nombre).resolve(strict=True)
    if not ruta.is_relative_to(raiz) or not ruta.is_file():
        raise ValueError("La entrada debe estar dentro de calibracion")
    return ruta


def cargar_csv(raiz, config):
    alias, tipo = config["vehiculo"], config["tipoVehiculo"]
    if not re.fullmatch(r"veh-\d{3,8}", alias) or tipo not in {"auto", "camioneta", "furgon", "camion_liviano", "otro"}:
        raise ValueError("Revisar el alias y tipo del vehículo")
    columnas, clases = config["columnas"], config.get("clases", {})
    if not columnas or set(columnas) - set(MEDIDAS + AUXILIARES) or len(set(columnas.values())) != len(columnas):
        raise ValueError("Mapeo de columnas inválido")
    if set(clases) - (set(MEDIDAS) & set(columnas)) or set(clases.values()) - CLASES:
        raise ValueError("Clase de evidencia inválida")
    ruta = archivo_privado(raiz, config["csv"])
    datos = ruta.read_bytes()
    huella = hashlib.sha256(datos).hexdigest()
    lector = csv.DictReader(io.StringIO(datos.decode("utf-8-sig"), newline=""),
                            delimiter=config["separador"], strict=True)
    cab = lector.fieldnames or []
    if not cab or "" in cab or len(set(cab)) != len(cab) or set(columnas.values()) - set(cab):
        raise ValueError("Verificar cabecera, separador y mapeo")
    filas = []
    for registro, fila in enumerate(lector, 1):
        if None in fila or None in fila.values():
            raise ValueError("Fila con cantidad incorrecta de columnas")
        ficha = leer_json(PLANTILLA)
        ficha.update(uso="personal", vehiculo=alias, tipoVehiculo=tipo)
        aux, lecturas, revisar = {}, {}, []
        for campo, col in columnas.items():
            valor = fila[col].strip()
            if not valor:
                continue
            try:
                if campo in MEDIDAS:
                    n = numero(valor)
                    if n > 9007199254740991:
                        raise ValueError()
                    if campo in {"km", "marchaMin"} and n > 100000:
                        raise ValueError()
                    lecturas[campo] = n
                    if campo in clases:
                        ficha["observacion"][campo] = [int(n) if n == n.to_integral() else float(n), clases[campo]]
                    else:
                        revisar.append(campo + ": falta clasificar la fuente")
                elif campo == "fecha":
                    aux[campo] = fecha(valor)
                else:
                    aux[campo] = valor
            except ValueError:
                revisar.append(campo + ": revisar el dato original")
        if "odometroInicial" in lecturas and "odometroFinal" in lecturas and lecturas["odometroFinal"] < lecturas["odometroInicial"]:
            revisar.append("odómetro final menor que el inicial")
        if lecturas.get("resolucionKm") == 0:
            revisar.append("resolución cero")
        if not aux.get("fecha"):
            revisar.append("falta fecha identificable")
        if not any(k in lecturas for k in ("km", "odometroInicial", "odometroFinal")):
            revisar.append("faltan lecturas de distancia")
        filas.append({"origen": config["csv"], "registro": registro, "huellaFuente": huella,
                      "huellaFila": hashlib.sha256(json.dumps(fila, sort_keys=True, ensure_ascii=False).encode()).hexdigest(),
                      "auxiliar": aux, "fichaPropuesta": ficha, "lecturas": lecturas, "revisar": revisar,
                      "faltan": [k for k in MEDIDAS if ficha["observacion"][k] is None]})
    return filas


def previos(raiz):
    for ruta in sorted(raiz.glob("viaje-*/ficha.json")):
        f = leer_json(archivo_privado(raiz, ruta))
        if f.get("uso") != "personal":
            continue
        o = f["observacion"]
        yield {"origen": str(ruta.relative_to(raiz)), "registro": 1, "fichaPropuesta": f,
               "auxiliar": {"fecha": (o.get("inicio") or o.get("fin") or "")[:10]},
               "lecturas": {k: Decimal(str(o[k][0])) for k in MEDIDAS if o.get(k) is not None}}


def coincidencia(a, b):
    if a["fichaPropuesta"]["vehiculo"] != b["fichaPropuesta"]["vehiculo"]:
        return None
    if a.get("huellaFila") and a["huellaFila"] == b.get("huellaFila"):
        return "fila idéntica; revisar sus fuentes"
    aux, otro = a["auxiliar"], b["auxiliar"]
    dia, dia2 = aux.get("fecha"), otro.get("fecha")
    ini, fin = "odometroInicial", "odometroFinal"
    mismos = {k for k, n in a["lecturas"].items() if b["lecturas"].get(k) == n}
    if {ini, fin} <= mismos:
        return "ambos odómetros coinciden" if dia == dia2 else "ambos odómetros coinciden; revisar fechas"
    if dia and dia == dia2:
        for k in ("horaTableroInicio", "horaLocalAproxInicio"):
            if aux.get(k) and aux[k] == otro.get(k):
                return "fecha y hora inicial de la misma fuente coinciden"
        if {ini, fin, "km"} & mismos:
            return "fecha y una lectura coinciden"
    return None


def preparar(raiz, config):
    raiz = raiz.resolve(strict=True)
    if raiz.name.casefold() != "calibracion":
        raise ValueError("Usar la carpeta privada calibracion")
    fuentes = [cargar_csv(raiz, fuente) for fuente in config["fuentes"]]
    if not fuentes or not all(fuentes):
        raise ValueError("Falta una fuente con filas")
    nuevas = [fila for fuente in fuentes for fila in fuente]
    anteriores = list(previos(raiz))
    candidatas = []
    for a, b in combinations(nuevas + anteriores, 2):
        if "huellaFuente" not in a:
            continue
        motivo = coincidencia(a, b)
        if motivo:
            a["revisar"].append(motivo)
            if "revisar" in b:
                b["revisar"].append(motivo)
            candidatas.append({"a": [a["origen"], a["registro"]], "b": [b["origen"], b["registro"]], "motivo": motivo})
    km = [f["lecturas"].get("km") for f in nuevas]
    suma = None
    if all(n is not None for n in km) and not any(f["revisar"] for f in nuevas):
        suma = str(sum(km, Decimal(0)))
    for f in nuevas:
        f["noAcreditadosPorEstaPreparacion"] = ["litros consumidos con evidencia independiente", "costo real del mismo alcance",
                                 "presupuesto prospectivo vinculado"]
        del f["lecturas"]
    return {"estado": "revisión privada previa", "sumaKmDeclaradosSinAlertas": suma, "filas": nuevas, "fichasPreviasContrastadas": len(anteriores),
            "posiblesDuplicados": candidatas}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("calibracion", type=Path)
    p.add_argument("config", help="Nombre del mapa JSON dentro de calibracion")
    args = p.parse_args()
    raiz = args.calibracion.resolve(strict=True)
    contenido = preparar(raiz, leer_json(archivo_privado(raiz, args.config)))
    # Entregar solo el informe completo y conservar cualquier revisión anterior.
    with TemporaryDirectory(dir=raiz) as tmp:
        archivo = Path(tmp) / "informe.json"
        archivo.write_text(json.dumps(contenido, ensure_ascii=False, indent=2), encoding="utf-8")
        salida = raiz / "revision-viajes.json"
        if os.name == "nt":
            archivo.rename(salida)  # Windows rechaza destinos existentes.
        else:
            salida.hardlink_to(archivo)
    print("Revisión preparada en la carpeta privada.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, csv.Error, TypeError):
        sys.exit("No se generó el informe. Revisa entradas, formato, permisos y si ya existe revision-viajes.json.")
