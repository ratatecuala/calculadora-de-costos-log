# Preparación de viajes personales desde un CSV privado

La entrega de [#12](https://github.com/ratatecuala/calculadora-de-costos-log/issues/12#issuecomment-7230319959) está pendiente de recepción local. El preparador trabaja sin red y únicamente genera una propuesta para revisión. Conservar los originales en una carpeta privada del equipo denominada `calibracion` y excluida de Git. Si el directorio habitual se sincroniza con un servicio de nube, se puede seleccionar otra carpeta local. Mantener fuera de Git los CSV, mapas, fichas y resultados.

## Preparación por Codex cuando llegue el archivo

1. Leer la cabecera, unidades y procedencias junto al propietario cuando el significado sea ambiguo. Identificar qué distancia representa cada columna (TRIP del tramo, TRIP acumulado o total del tablero). Solo mapear a `km` la distancia del tramo conocida. Mantener las lecturas brutas en el archivo original. La resolución del instrumento afecta la interpretación de diferencias cortas.
2. Usar un mapa privado `mapa.json` para relacionar la cabecera exacta del archivo con los campos de #55. Una fuente se refiere a un vehículo y a recorridos personales. Puede haber varias fuentes. Las columnas adicionales se conservan en el original, que se identifica mediante SHA-256 y número de registro. Usar una clase por columna únicamente cuando toda la columna tenga esa procedencia. Ante mezcla o duda, omitir la clase y revisar cada registro.
3. Contrastar con las fichas previas `calibracion/viaje-*/ficha.json` y otros CSV de la lista de fuentes. Para un respaldo JSON móvil o un ZIP previo, revisar la identidad y extraer una copia de sus fichas personales a una carpeta privada de trabajo antes del cotejo. Nunca restaurar un respaldo en el teléfono para hacer este análisis.
4. Ejecutar `python scripts/campo/preparar_csv_privado.py RUTA/calibracion mapa.json`. Leer `revision-viajes.json` en privado. Cada alerta identifica los dos registros para decidir si son el mismo viaje, mediciones complementarias o una colisión. Revisar cronología, minutos de marcha y resolución contra la evidencia. Conservar las dos fuentes cuando se seleccione una medición preferente. Ante registros sin alias/fecha/lecturas suficientes, hacer cotejo manual.
5. Comprobar el número de viajes únicos y la suma decimal de las distancias respaldadas **después** de resolver coincidencias. La suma opcional del informe solo cubre filas de entrada sin alertas y con todos los km informados. Comparar con el agregado comunicado por el propietario en privado y documentar diferencias, sin ajustar mediciones para hacerlo coincidir.
6. Para incorporación posterior, validar cada ficha definitiva con `validarFicha` de `src/shared/campo/contrato.js`. Conservar los ID ya asignados y los originales sellados. Para viajes retrospectivos sin presupuesto, el intercambio #55 admite `original: null`. Ensayar `crearPaquete` y `verificarPaquete` con copias separadas y cotejar los valores tras la ida y vuelta. Distinguir un paquete CLI de la copia de seguridad de la PWA. Revisar el resultado antes de incorporar datos al dispositivo o al registro activo.

### Ejemplo ficticio de mapa privado

```json
{
  "fuentes": [{
    "csv": "observaciones.csv",
    "separador": ";",
    "vehiculo": "veh-901",
    "tipoVehiculo": "auto",
    "columnas": {
      "fecha": "Dia",
      "km": "TripDelTramoKm",
      "odometroInicial": "OdoInicioKm",
      "odometroFinal": "OdoFinKm",
      "horaTableroInicio": "RelojTablero",
      "horaLocalAproxInicio": "HoraLocalReferida",
      "transcurridoMin": "MinutosTranscurridos"
    },
    "clases": {"km": "MEDIDO", "odometroInicial": "DECLARADO", "odometroFinal": "DECLARADO"}
  }]
}
```

El preparador acepta UTF-8 con o sin BOM, separador explícito y decimales sin separadores de miles. Admite también `marchaMin`, `resolucionKm`, `horaTableroFin`, `horaLocalAproxFin`, `tripInicio` y `tripFin`. Los valores no interpretables quedan pendientes de revisión. Los tiempos aproximados y de tablero quedan en el auxiliar. Solo un instante de fecha, hora y zona respaldadas se podrá promover al inicio o fin de #55. El tiempo transcurrido incluye detenciones; los minutos efectivos de marcha tienen un campo propio.

| Qué se puede contrastar al recibir los originales | Evidencia adicional necesaria |
|---|---|
| Identidad de viajes, fechas, continuidad del odómetro, suma de km de tramos y consistencia TRIP/odómetro | Alias estable, resolución y lecturas de la misma fuente. Una interrupción entre dos viajes puede corresponder a circulación no registrada. |
| Orden y tiempos registrados | Identificar reloj, fecha, huso y carácter aproximado; contrastar solo dentro de una misma referencia. |
| Litros consumidos y km/L de un intervalo | Lleno inicial y final, odómetros, todas las cargas parciales y litros respaldados. La aguja y el consumo instantáneo no acreditan el gasto del viaje. |
| Pesos de combustible, TAG, desgaste y fijos | Precio y evidencia del alcance comparable, comprobantes por partida y datos de periodo cuando correspondan. Compras de combustible y consumo asignado se informan por separado. |
| Error económico prospectivo del MVP | Presupuesto previo conservado, costo observado de igual alcance y muestras independientes. Viajes personales por sí solos tampoco acreditan demanda comercial. |

Prueba sintética reproducible: `python tests/campo/test_preparar_csv_privado.py`.
