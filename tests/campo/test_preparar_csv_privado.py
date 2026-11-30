"""Pruebas del preparador privado con información ficticia y validadores reales de #55."""
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

RAIZ = Path(__file__).resolve().parents[2]
RUTA = RAIZ / "scripts/campo/preparar_csv_privado.py"
spec = importlib.util.spec_from_file_location("preparador", RUTA)
prep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prep)


class Preparacion(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.priv = Path(self.tmp.name) / "calibracion"
        self.priv.mkdir()
        self.ruta = self.priv / "fuente.csv"
        self.cab = ["dia", "trip", "odo1", "odo2", "reloj", "duracion", "nota"]
        self.cfg = {"fuentes": [{"csv": "fuente.csv", "separador": ";", "vehiculo": "veh-901",
                                "tipoVehiculo": "auto", "columnas": dict(fecha="dia", km="trip",
                                odometroInicial="odo1", odometroFinal="odo2", horaTableroInicio="reloj",
                                transcurridoMin="duracion"), "clases": dict(km="MEDIDO",
                                odometroInicial="DECLARADO", odometroFinal="DECLARADO")}]}

    def escribir(self, *filas):
        with self.ruta.open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(self.cab)
            w.writerows(filas)

    def informe(self):
        return prep.preparar(self.priv, self.cfg)

    def test_preserva_y_valida_contrato(self):
        self.escribir(["12/02/2026", "1,4", "1000", "1001", "09:00", "12", "texto; ficticio"],
                      ["13/02/2026", "2,1", "1001", "1003", "", "", ""])
        datos = self.ruta.read_bytes()
        r = self.informe()
        self.assertEqual(r["sumaKmDeclaradosSinAlertas"], "3.5")
        fila = r["filas"][0]
        self.assertEqual(fila["huellaFuente"], hashlib.sha256(datos).hexdigest())
        self.assertEqual(self.ruta.read_bytes(), datos)
        f = fila["fichaPropuesta"]
        self.assertEqual(f["observacion"]["km"], [1.4, "MEDIDO"])
        self.assertEqual(fila["auxiliar"]["transcurridoMin"], "12")
        self.assertEqual(fila["auxiliar"]["horaTableroInicio"], "09:00")
        self.assertIsNone(f["observacion"]["inicio"])
        self.assertIsNone(f["observacion"]["marchaMin"])
        self.assertIsNone(f["observacion"]["intervalo"])
        self.assertIsNone(f["plan"]["kmL"])
        js = """import {validarContexto, validarObservacion, validarPlan} from './src/shared/campo/evidencia.js';
import {readFileSync} from 'node:fs';
const f = JSON.parse(readFileSync(0, 'utf8'));
validarContexto(f); validarObservacion(f.observacion,false,f.vehiculo); validarPlan(f.plan,false);"""
        subprocess.run(["node", "--input-type=module", "-e", js], cwd=RAIZ, check=True, input=json.dumps(f), text=True)
        if os.environ.get("VITE_NODE_CSV"):
            subprocess.run([os.environ["VITE_NODE_CSV"], "tests/campo/comprobar-csv.mjs"],
                           cwd=RAIZ, check=True, input=json.dumps(f), text=True)

    def test_fila_repetida_y_ficha_previa(self):
        fila = ["2026-02-12", "1,4", "1000", "1001", "09:00", "", ""]
        self.escribir(fila, fila)
        previo = self.priv / "viaje-901"
        previo.mkdir()
        f = self.informe()["filas"][0]["fichaPropuesta"]
        f["observacion"]["inicio"] = "2026-02-12T09:00:00-03:00"
        (previo / "ficha.json").write_text(json.dumps(f))
        r = self.informe()
        self.assertEqual(r["fichasPreviasContrastadas"], 1)
        self.assertEqual(len(r["posiblesDuplicados"]), 3)
        self.assertIsNone(r["sumaKmDeclaradosSinAlertas"])
        self.assertEqual(len(r["filas"]), 2)

    def test_incompleto_y_cero(self):
        self.escribir(["12/02/2026", "", "1000", "", "", "", ""],
                      ["12/02/2026", "0", "", "", "", "", ""],
                      ["12/02/2026", "s/d", "", "", "", "", ""])
        r = self.informe()
        self.assertFalse(r["posiblesDuplicados"])
        self.assertIn("km", r["filas"][0]["faltan"])
        self.assertEqual(r["filas"][1]["fichaPropuesta"]["observacion"]["km"], [0, "MEDIDO"])
        self.assertTrue(r["filas"][2]["revisar"])

    def test_no_sobrescribe_y_rechaza_columnas_ambiguas(self):
        import sys
        self.escribir(["12/02/2026", "1,4", "", "", "", "", ""])
        (self.priv / "mapa.json").write_text(json.dumps(self.cfg))
        orden = [sys.executable, str(RUTA), str(self.priv), "mapa.json"]
        subprocess.run(orden, check=True, capture_output=True)
        informe = self.priv / "revision-viajes.json"
        original = informe.read_bytes()
        self.assertNotEqual(subprocess.run(orden, capture_output=True).returncode, 0)
        self.assertEqual(informe.read_bytes(), original)
        self.ruta.write_text("dia;dia\n1;2\n")
        with self.assertRaises(ValueError):
            self.informe()


if __name__ == "__main__":
    unittest.main()
