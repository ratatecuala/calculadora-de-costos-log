# Ensayo interurbano de dos días

Todos los valores son **SIMULADOS**. El mismo furgón recorre 240 km entre el 10 y el 11 de noviembre de 2026. El intervalo incluye ciudad y autopista, con carga parcial y el aire acondicionado apagado. Un antecedente separado del 7 al 8 de noviembre termina en el km 1120 y aporta 120 km / 15 L = 8 km/L al presupuesto sellado el día 9.

El [libro auxiliar CSV](ensayo-dos-dias-recargas.csv) es la fuente de las cuatro recargas del ensayo. Los horarios son ficticios, en hora de Chile (UTC−03). El contrato #55 toma solo el día, odómetro, tipo de carga y litros. El CSV conserva además la hora, el precio, el total y la fuente de cada compra.

| Momento simulado | Odómetro | Evento |
| --- | ---: | --- |
| Día 10, 07:50 | 1120 km | Lleno inicial antes de salir |
| Día 10, 08:00–09:00 | 1120–1140 km | Viaje urbano |
| Día 10, 10:00–12:00 | 1140–1220 km | Viaje mixto, con recarga parcial a las 10:30 en el km 1160 |
| Día 11, 08:00–10:00 | 1220–1320 km | Viaje por autopista, con recarga parcial a las 08:45 en el km 1260 |
| Día 11, 11:00–12:00 | 1320–1360 km | Viaje mixto |
| Día 11, 12:10 | 1360 km | Lleno final después de llegar |

Los presupuestos sellados el día 9 suman **30 L previstos** (240 km / 8 km/L). El intervalo lleno a lleno registra **24 L** (4 + 8 + 12), una muestra de validación a 10 km/L. El error firmado es **+25 %**: (30 − 24) / 24 × 100. El presupuesto sobreestima el consumo en 6 L.

Las tres compras posteriores a la apertura suman **34.000 CLP** (4800 + 11.200 + 18.000). El lleno inicial de 38.500 CLP establece el punto de partida y se excluye de esa suma. El promedio ponderado de las compras (34.000 / 24 ≈ 1416,67 CLP/L) describe los precios pagados. Para fijar el costo contable exacto del combustible consumido haría falta valorar las existencias del estanque.

| Día y clase del viaje | Km | Presupuesto a 8 km/L | Litros asignados desde el intervalo | Referencia de combustible |
| --- | ---: | ---: | ---: | ---: |
| 10 · urbano | 20 | 2,5 L | Sin asignación | Sin asignación |
| 10 · mixto | 80 | 10 L | 8 L | 9600 CLP a 1200 CLP/L |
| 11 · interurbano por autopista | 100 | 12,5 L | Sin asignación | Sin asignación |
| 11 · mixto | 40 | 5 L | 4 L | 6000 CLP a 1500 CLP/L |

La carga es parcial y el aire acondicionado está apagado en los cuatro viajes. El intervalo combina ciudad y autopista, cuyos consumos específicos pueden diferir. Las asignaciones de 8 L y 4 L son ilustrativas y comparten una sola medición. Los dos viajes de una sola clase conservan la medida global del estanque. El informe identifica la incompatibilidad con el intervalo mixto y deja sin calcular los litros atribuibles a esos viajes. En los cuatro viajes falta un comprobante directo de gasto. El informe mantiene pendiente la comparación económica integral.

## Comprobaciones

1. Agrupar cuatro fichas del mismo intervalo produce tres repeticiones y una muestra de validación. El antecedente constituye una muestra distinta de calibración. En ambos grupos la desviación muestral queda vacía.
2. Las resoluciones de distancia de los dos viajes mixtos son 1 km y 0,1 km. Sus incertidumbres ficticias son ±0,5 y ±0,05 km. Las del intervalo son ±1 km y ±0,25 L. Las pruebas verifican los extremos calculados con esas entradas, sin convertirlos en niveles de confianza. Si falta la incertidumbre del viaje o la de los litros, el rango queda vacío. Si la distancia mínima del intervalo llega a cero, el límite superior queda abierto.
3. El ensayo comprueba el rechazo de un intervalo de calibración presentado como validación, de un corte superpuesto, de un viaje que termina fuera de fecha y de dos versiones contradictorias de las cargas del mismo intervalo.
4. Eliminar el lleno final, dejar desconocidos los litros de una parcial o declarar el registro incompleto impide calcular el rendimiento. Un odómetro final de viaje ausente bloquea la asignación al viaje. Un precio desconocido permite conservar los litros estimados y deja sin calcular el monto en pesos.

Para reproducir con las dependencias del proyecto instaladas, desde la raíz ejecuta:

```sh
npm test -- tests/campo-dos-dias.test.ts
```

Los ocho casos ejercitan las funciones públicas de #55 sobre la plantilla del proyecto. Para reproducir la regresión conjunta con el contrato y el resto del proyecto, ejecuta `npm ci` y `npm test`. Los [objetivos iniciales de #12](https://github.com/ratatecuala/calculadora-de-costos-log/issues/12#issuecomment-7183156206) están aprobados. El criterio estadístico final y la precisión empírica siguen pendientes de evidencia física.
