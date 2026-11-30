# A-89 · Plan de implementación para revisión del propietario

**Estado al 29-11-2026, Chile.** Preparación sobre el diseño de [docs/32 §§15–16](../32-diseno-modalidades-a89.md), los [casos de #59](README.md) y la [aceptación de #61](../../scripts/aceptacion-a89/README.md). La ejecución de las etapas comerciales requiere autorización del propietario. Referencias de esta ronda: #34 `1e81296`, #55 `89c9139`, #59 `1a6c54b` y #61 `09a21cc`. Fijar el commit vigente de cada dependencia cuando comience la implementación.

## Qué calcula el único motor

Todas las comparaciones usan la misma base de pesos. D suma combustible, peajes/TAG, ayudantes y otros desembolsos atribuibles. W es el desgaste por los kilómetros del recorrido. CF corresponde a gastos fijos asignados por hora. R es la meta de remuneración por las horas correspondientes y P es el precio elegido. Usar las horas y costos del motor y conservar la procedencia y cobertura de cada partida.

| Medida | Simplificada | Detallada |
|---|---|---|
| Costo operativo | D + W | D + W |
| Costo antes de remuneración propia, incluidos los fijos | Sin cálculo | D + W + CF |
| Base para el precio | D + W + R | D + W + CF + R |
| Precio sugerido | techo a $1.000 de (base / (1 − margen) + recargos CLP) | Misma regla sobre su base |
| Saldo tras desembolsos | P − D | P − D |
| Excedente operativo | P − D − W | P − D − W |
| Resultado antes de remuneración, incluidos los fijos | Sin cálculo | P − D − W − CF |
| Resultado sobre la meta | P − D − W − R, con exclusión de fijos visible | P − D − W − CF − R |

Usar margen como fracción entre 0 y 0,80 inclusive. Mantener precisión interna hasta presentar. Redondear un valor puntual al peso según #59, una cota inferior hacia abajo y una superior hacia arriba, también con pérdidas. GM-1 separa $26.002 operativos de la base de $39.402. GM-2 conserva $28.998 de excedente aunque falten fijos. GM-3 da $51.000 sugeridos. Conservar el signo si el precio elegido resulta insuficiente.

## Secuencia propuesta

| Etapa | Archivos y dependencia | Criterio de salida |
|---|---|---|
| 1. Congelar la referencia | Mantener inmutables los originales de `docs/casos-dorados-a89/` de #59, el lector de #61 y los históricos. Reproducir regresión en el HEAD comercial y guardar los SHA antes de editar. | 23 escenarios, 184 cifras, 115 estados, H1–H3 y cuatro observaciones de GM-7 identificables. Casos de ampliación B-1 a B-6 con su propio alcance. |
| 2. Acordar tipos y alcance | Alinear con #55 `src/shared/campo/tipos.ts`; extraer/reexportar la definición común desde `src/shared/modalidad.ts` si procede. En `src/shared/alcance.ts`, seleccionar partidas y estados antes de llamar al cálculo. Revisar `src/engine/inputs.ts`, `measures.ts`, `rounding.ts` y `types.ts` para reutilizar las operaciones. Centralizar cualquier operación faltante en el motor. | El selector y el adaptador carecen de aritmética paralela. Dependen de cada partida solo las cifras que la incluyen. Distinguir cero inicial, declarado, comprobado, desconocido, no aplicable y las dos exclusiones. CF excluido voluntariamente impide rotular un resultado como integral. |
| 3. Sesión y formulario | `src/web/session.ts`, `draftStore.ts`, `components/Calculator.tsx`, `styles.css`. Aplicar la modalidad inicial, antecedentes del borrador y cobertura según docs/32. Introducir la activación local de ensayo solo cuando se autorice. | Primera sesión simplificada, borrador antiguo en detallada, conservar CF/h, procedencia y P al alternar. Marcar P para reconfirmación en cada cambio. Chip de ejemplo desaparece al editar. Contrastar GM-7 en la misma sesión, teléfono y escritorio. |
| 4. Emisión y lectura | `src/web/jobs.ts`, `src/shared/snapshot.ts`, mapeadores de `src/web/cloud/`, `components/History.tsx` y `QuoteView.tsx`. Mantener lista blanca de `src/shared/clientQuote.ts`. Evaluar v4 para emisiones nuevas mediante validación de tamaño y retención. | H1–H3 conservan importes, bytes, versión y modalidad desconocida; abrirlos hace cero escrituras y cero llamadas al cálculo. Ensayar ≤11.000 bytes UTF-8, A-38 y rechazo atómico. Los datos internos quedan fuera de PDF, WhatsApp y enlace compartido. Cualquier incompatibilidad de esquema se eleva antes de habilitar guardado. |
| 5. Adaptador y revisión | Implementar el adaptador de `scripts/aceptacion-a89/` contra las operaciones reales de sesión, historial y motor. El proceso Python de #61 conserva los esperados. Verificar también integración y regresión con la funcionalidad desactivada. | `aceptar.py` sale 0 ante la captura real completa y falla ante mutaciones controladas. Solicitar revisión independiente de GPT sobre commit y CI antes de habilitar nada. |

## Riesgos que determinan la aceptación

- **Cobrar de menos por un faltante.** Mostrar el piso de costo, el techo de excedente y las exclusiones al lado del importe afectado. El cero inicial sin confirmar mantiene el valor desconocido. Un CF desconocido deja puntual el excedente operativo si sus partidas están cubiertas.
- **Doble conteo o comparación con distinta cobertura.** Usar una composición declarada de fijos y desgaste. El KPI de #12 compara D + W en simplificada y D + W + CF en detallada a igual alcance. Eliminar R y P de ese KPI. Denominador cero deja el porcentaje sin cálculo.
- **Que una prueba certifique su propio cálculo.** El adaptador recibe solo las entradas, usa sesiones reales y cuenta operaciones reales. El cotejo externo conserva los 184 valores y 115 estados literales. Ausencia de adaptador devuelve código 2. Un ensayo ficticio o una coincidencia con la planilla carecen de valor como validación empírica del 10 %.
- **Modificar cotizaciones emitidas.** Probar recorrido real de historial con vigilancia de almacenamiento y motor, recuperación del borrador y bytes previos/posteriores. Ensayar archivos antiguos y nuevas emisiones por separado.
- **Divergencia entre ramas.** Revisar diferencias desde los SHA anteriores, especialmente en #55 y en snapshot v3. Los gastos por componente, fijos por periodo, partidas personalizadas y cambios tributarios precisan su propio alcance antes de llegar al motor.
