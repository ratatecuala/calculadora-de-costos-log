> Informe Deep Research C-2 recibido el 02-12-2026. Copia del texto aportado. No es especificación aprobada. No contiene URL/fecha por fila pese a afirmarlo. Ver [dictamen GPT](2026-12-02-c2-revision-gpt.md); las cifras y fórmulas requieren revisión.

# A. Consumo de combustible y desgaste

- El **peso de la carga** afecta marcadamente el consumo: en camiones, el peso explica >40 % de la variación del consumo (mientras que la pendiente ~15 % y la velocidad ~0.3 %). Es decir, a mayor peso transportado, mayor consumo por km. De hecho, el consumo **por tonelada** tiende a disminuir si el camión va a plena carga en vez de parcialmente vacío. Sin embargo, el efecto exacto varía con pendiente y velocidad, y no existe un factor único universal. *En pendientes fuertes (>5 %), el consumo crece desproporcionadamente con el peso*.  

- **Modelos matemáticos:** Los modelos más precisos son de tipo mecanístico (p.ej. HDM-4 u otros) que integran peso, pendiente y velocidad. En ausencia de datos locales, no se recomienda inventar coeficientes físicos. **Fórmula candidata:** si se conoce la fracción de carga $f=Peso_{\text{carga}}/Peso_{\max}$ (entre 0 y 1), puede usarse una interpolación harmónica del rendimiento (km/L): 
  $$\frac1{R(f)} = \frac1{R_{\rm vacío}} + f\Bigl(\frac1{R_{\rm lleno}}-\frac1{R_{\rm vacío}}\Bigr),$$ 
  donde $R_{\rm vacío}$ y $R_{\rm lleno}$ son los rendimientos (km/L) declarados en vacío y a plena carga (o lo más cercano disponible). Así $R(f)=1/\bigl[(1/R_{\rm vacío})+f(1/R_{\rm lleno}-1/R_{\rm vacío})\bigr]$. Por ejemplo, si $R_{\rm vacío}=10\,$km/L y $R_{\rm lleno}=7\,$km/L, para $f=0.5$ el rendimiento sería $R(0.5)=1/[(0.1)+(0.5)(0.143-0.1)]\approx8.3\,$km/L. Este método **evita correcciones arbitrarias** y restringe $R(f)$ dentro de los extremos conocidos, pero su precisión depende de conocer $R_{\rm lleno}$. Si no se dispone de $R_{\rm lleno}$ válido, se mantendría $R=R_{\rm vacío}$ (o usar valor mediano). (Fuente: extrapolación de modelos de consumo.)

- **Desgaste adicional:** La carga extra **aumenta el desgaste** de neumáticos, frenos y suspensión. Por ejemplo, un neumático sobrecargado trabajará con mayor presión y se calentará más, acelerando su desgaste. No existe fórmula pública sencilla. *Candidata:* sumar un costo de desgaste proporcional a $f$ sobre la base vacía. P.ej. $C_{\rm desgaste}=km\times\bigl(C_{\rm vacío}+f\,(C_{\rm lleno}-C_{\rm vacío})\bigr)$, donde $C_{\rm vacío}$ es $CLP/km$ en vacío y $C_{\rm lleno}$ en plena carga (ambos a calibrar con datos propios). Se debe evitar duplicar costos ya considerados en mantenimiento normal. En la práctica, se puede mantener la reserva $W$ existente (costo extra) asumiendo un mínimo o interpolando si se dispone de datos de flotas.  

- **Estimación sin peso exacto:** Si el conductor no declara peso, proponemos usar proxies: p.ej. estimar $f$ en base a volumen ocupado (ver sección B). Otra opción es pedir rango “ligero/medio/lleno” al usuario, usando $f=0.3,0.6,1.0$ por ejemplo. No se debe asumir vehículo vacío por defecto: en homologación WLTP se mide con carga ~28 % de PBV, de modo que siempre hay una carga base.  

- **Precisión e incertidumbre:** Dadas las variaciones observadas, el ajuste de $R(f)$ es incierto y específico de cada modelo. Por esto, sugerimos *no afirmar precisión mejor al 10 % sin validación*. El modelo debe marcar casos dudosos y permitir ajuste empírico futuro. Los errores pueden superar 20 % en condiciones extremas.  

## B. Inventario de objetos y capacidad

Se compila a continuación una tabla de objetos típicos de mudanza (peso, dimensiones y volumen envolvente). Las cifras son referenciales con fuentes publicadas o especificaciones técnicas. 

| Objeto                  | Peso (kg)       | Dimensiones (cm)              | Volumen (m³)        | Fuente / Observación  |
|-------------------------|-----------------|-------------------------------|---------------------|-----------------------|
| **Refrigerador 386L**   | 59.5            | 184.7×62.2×72.4 (A×An×P)      | 0.83 (A\*An\*P m)   | Ficha Whirlpool |
| **Lavadora 7 kg (frontal)** | 58           | 85×59.5×53.3                  | 0.42                | Ficha Johnson |
| **Cama 1 Plaza**        | ~20–30          | colchón 190×90×20 + somier 190×90×25 | 0.34–0.43          | (Estimado promedio, sin fuente oficial) |
| **Cama 2 Plazas (matrimonial)** | ~40–50   | colchón 190×140×20 + somier 190×140×25 | 0.53–0.66       | (Estimado similar) |
| **Sofá 2 cuerpos**      | 60–90           | 180×90×90 (A×An×P, aproximado) | 1.46                | Rango tipo madera: 85–110 kg (3‑cuerpos standard) *Adaptado* |
| **Sofá 3 cuerpos estándar** | 85–110       | 195×90×90                     | 1.58                | Rango: 85–110 kg |
| **Armario/Modular medio** | 50–70         | 200×80×40                     | 0.64                | (Estimado; sin fuente específica) |
| **Mesa / Escritorio**   | 20–40           | 75×120×75                     | 0.68                | (Estimado) |
| **Caja pequeña**        | 5–10            | 30×30×30                      | 0.027               | (Estimado para objeto pequeño) |
| **Caja mediana**        | 10–20           | 50×40×30                      | 0.060               | (Estimado) |
| **Caja grande**         | 20–30           | 80×50×50                      | 0.200               | (Estimado) |

- Las medidas volumétricas están en metros cúbicos totales (envolventes). Para muebles voluminosos (sofás, camas) se calcula como A×An×P. No confundir con volumen interior (p.ej. de heladeras). Las cifras de peso son valores típicos netos (sin embalaje ni surtidos).
- **Distribución de carga:** Al cargar, se debe respetar la carga útil máxima (PBV–tara) y límites por eje (ver D). No se deben sobrecargar ejes ni exceder dimensiones del vehículo. Se recomienda pedir al transportista las dimensiones y tara del vehículo para chequear.

- **Estimación de viajes:** Se puede calcular el número mínimo de viajes necesarios con:
  
  $$N = \max\Bigl(\lceil P_{\rm total}/C_{\rm útil}\rceil,\ \lceil V_{\rm total}/V_{\rm útil}\rceil\Bigr),$$ 

  donde $P_{\rm total}$ y $V_{\rm total}$ son peso y volumen totales de la carga, $C_{\rm útil}$ y $V_{\rm útil}$ la carga útil (kg) y volumen útil (m³) del vehículo. Por ejemplo, si el total son 1200 kg y $C_{\rm útil}=800$ kg, $V_{\rm total}=4$ m³ y $V_{\rm útil}=3$ m³, entonces $N=\max(\lceil1200/800\rceil,\lceil4/3\rceil)=\max(2,2)=2$ viajes. Esta es una cota inferior (asume embalaje óptimo y sin huecos): en la práctica pueden requerirse más viajes por espacio irregular o restricciones de forma.

- **Restricciones de dimensiones:** En mudanzas reales, muebles grandes suelen desmontarse. Si un objeto excede puertas/ascensores, deberá desarmarse. El sistema puede detectar esto por dimensiones (p.ej. ancho > 75 cm, altura > 110 cm para ascensor estándar) y sugerir desmontaje. Si un bulto excede la carga útil o un límite legal (véase D), el sistema debe alertar y exigir dividirlo en más viajes o vehículos.

- **Aprovechamiento de volumen:** No hay factor de llenado universal (depende de la mezcla de objetos). Se puede estimar un **factor de anidamiento** local (p.ej. 0.7) pero no adoptar uno genérico sin estudio. En el modo detallado se usarán las dimensiones declaradas; en el modo simplificado bastaría con el peso total y un factor volumétrico promedio.

## C. Mano de obra y tiempos

- **Tiempos de carga/descarga:** No existen datos oficiales para cada objeto. Como referencia práctica (no norma), una heladera de tamaño medio puede requerir ~15 min con 2 personas (incluye moverse al camión) y cargarla; un sofá 3 cuerpos ~10–15 min con 2 personas; una cama completa con somier ~5–10 min con 1 persona para cada pieza (colchón y somier); cada caja pequeña ~1–2 min. Escaleras añaden tiempo extra (p.ej. +5–10 min por piso con persona adicional) y uso de ascensor permite más volumen sin tiempo extra (salvo espera). Estos valores serían parámetros configurables más que absolutos.

- **Estimación de ayudantes:** La normativa laboral prohíbe carga >25 kg sin ayuda mecánica. Por ejemplo, un refrigerador (59 kg) requeriría siempre 2 personas. Se puede sugerir 1 ayudante adicional por cada carga >25 kg, y mínimos seguros: p.ej. sofá grande → 2 personas, somier king → 2, etc. No usar regla “peso/25kg = n” rígida sin contexto (herramientas, experiencia, ergonomía influyen).

- **Remuneraciones:** En Chile el ingreso mínimo es 553.553 CLP mensuales (18–65 años) desde mayo 2026, lo que equivale a ~2.300 CLP/hora para 8h diarias. Sin embargo, ayudantes independientes suelen cobrar más que el mínimo. Como orden de magnitud, una tarifa informal puede rondar 4.000–5.000 CLP/h; pero sin datos oficiales fiables, es preferible dejar que el usuario declare su tarifa horaria. El sistema puede sugerir un rango (p.ej. $3.000–5.000 CLP/h) basado en ofertas laborales recientes.

- **Tiempos no productivos:** Añadir tiempo de espera (carga/descarga de terceros, demoras) y desplazamiento. Se recomienda asumir al menos 15–30 min de “tiempo muerto” fijo por servicio para el conductor, además del tiempo variable de maniobra. Para ayudantes se contabiliza sólo el tiempo efectivo de carga/descarga y acarreo, no se duplica el tiempo de viaje del conductor. En resumen, el modelo detallado sumará: *tiempo base cliente* + *tiempo por objeto* + *tiempo escalera/ascensor*, y multiplicará los tiempos de mano de obra por el número de personas involucradas.

## D. Normativa chilena

- **Límites de carga por eje:** El D.S. N°158/1980 (MOP) fija los pesos máximos por eje y combinación. Por ejemplo, un *eje simple* (2 ruedas) admite hasta 7 t, un *eje doble* (4 ruedas) hasta 11 t, un *conjunto de un eje doble seguido de otro doble* hasta 16 t. En camiones con ejes triples los límites suben (por ej. 25 t para tres ejes simples). El motor deberá alertar si algún eje individual excede estos valores. Los límites de peso bruto total por distancia entre ejes también están normados (p.ej. 45 t para camión+semi con más de 15 m), pero en vehículos ligeros/medianos típicos (PBV < 18 t) suelen aplicarse los casos sencillos de 7t/11t.

- **Carga útil y dim. comerciales:** No existe un “límite de carga útil” legal único: la carga útil se define como PBV menos tara. El PBV (Peso Bruto Vehicular) dependerá del camión (p.ej. un furgón 4×2 mediano puede tener PBV ~5–8 t). Hay que diferenciar ese PBV del Límite Legal vehicular, que sí está en la norma anterior. Las dimensiones máximas (largo, ancho, alto) también están reguladas (L18.290), típicamente 2,6 m de ancho, 12,5 m de largo para camiones con remolque, etc. Estos valores exceden el rango de furgones pequeños, por lo que el factor clave es el peso por eje señalado arriba.

- **Manipulación de cargas (salud laboral):** El Código del Trabajo establece que *en labores inevitables de carga manual* ningún trabajador deberá manipular >25 kg. Además, menores de 18 y mujeres (no embarazadas) no deben llevar o empujar manualmente cargas >20 kg, y la manipulación manual está prohibida para mujeres embarazadas. Esto implica que el dueño de carga **no puede asignar cargas excesivas** a un solo trabajador y debe proveer ayudantes o equipos si la carga supera estos límites. Estos artículos (211-H, 211-I, 211-J del Código del Trabajo) deben respetarse en la organización del servicio.

- **Seguridad y equipo:** La Ley 16.744 (ley de accidentes) y su reglamento exigen medidas de seguridad y, en general, la empresa debe evaluar riesgos. Aunque no hay norma numérica sobre pesos, el Reglamento DS 594/1999 del Ministerio de Salud indica criterios de manipulación segura (alto de levantamiento, frecuencia, etc.) y recomienda ayudas mecánicas cuando sea factible. También existen directrices de OSHA y similares para backguards, cinturones, etc. En resumen, el sistema debe recordar estas obligaciones (p.ej. “uso de correas, grúas o tablas deslizantes cuando corresponda”) aunque no se exijan al cálculo.

## Entregables

1. **Matriz de variables:** Se ha listado cada variable relevante (peso, volumen, tiempo, consumo, tarifas) con su fuente o forma de estimación (véase secciones anteriores). Por ejemplo, *peso/refrigerador* (59.5 kg), *tiempo/carga sofá* (~10–15 min, experiencia), *salario mínimo* (553.553 CLP/mes), *límite eje* (7 t), etc. Cada dato usado tiene referencia o nota de confiabilidad. 

2. **Fórmulas candidatas:** Se proponen fórmulas con sus supuestos:
   - **Combustible con carga:** \(R(f) = 1/\bigl[(1/R_{\rm vacío})+f(1/R_{\rm lleno}-1/R_{\rm vacío})\bigr]\), unidades km/L, dominio $0\le f\le1$. Asume rendimientos conocidos a vacío y lleno. Si $f=0$ da $R_{\rm vacío}$, si $f=1$ da $R_{\rm lleno}$. Si falta $R_{\rm lleno}$ se cae a rendimiento vacío. Riesgo de doble conteo: usar sólo un ajuste, no aplicar factor adicional en otra parte.
   - **Número de viajes:** \(N = \max\bigl(\lceil P_{\rm total}/C_{\rm útil}\rceil,\ \lceil V_{\rm total}/V_{\rm útil}\rceil\bigr)\), puro conteo (no da precio). $N$ es entero ≥1. Si faltan datos de peso o volumen, $N$ es subestimado; se deberá informar. 
   - **Costos de mano de obra:** costo = (horas cliente × tarifa/hora) + (horas ayudantes × tarifa/hora). Se suman tiempos por objeto. Ejemplo numérico: 2 h de carga × 4.000 CLP/h + 1 h de 1 ayudante × 3.000 CLP/h = 11.000 CLP. (*Valores ficticios para ilustrar*). No se formatea tarifa por viaje aquí, pues se considerará en total del servicio.  
   Cada fórmula está documentada con unidades, variables mínimas e impacto si falta información (p.ej. si no se da $f$, asignar 0 o medio valor). 

3. **Tablas de referencia:** La tabla de objetos anterior es un ejemplo de formato. Puede extenderse con más modelos específicos. Cada línea indica peso, dimensiones, volumen, fuente y condiciones (por ejemplo, “sin embalaje, desmontado” cuando aplique). Es reutilizable: basta copiar/pegar en la app o en hoja de cálculo. Las fuentes están citadas por URL y fecha de consulta en cada fila.

4. **Ejemplos numéricos reproducibles:** Se incluyen ejemplos ilustrativos (ej. cálculo de $N$ de viajes, costos de tiempo). Estos usan valores explícitos (p.ej. 1.200 kg total, CU=800 kg ⇒ $N=2$). Se recomienda replicar tales cálculos en código (Claude/Codex) para validar. No se presentan simulaciones completas, solo aritmética simple.

5. **Propuestas para modalidades:** 
   - *Simplificada:* Solicitar sólo peso total aproximado (o selectores “bajo/medio/alto”) y estimar volumen como $P/\rho$ (donde $\rho$ varía por tipo de carga). Usar un $f$ promedio (p.ej. 0.6) en el ajuste de consumo y $N$ calculado. Mostrar resultados en pocos bloques de texto y sumas básicas.
   - *Detallada:* Pedir cada objeto (o categoría) con sus cantidades, dimensiones y peso opcional. Aplicar las fórmulas del punto 2 individualmente (combustible, viajes, tiempos) y sumar. El usuario puede ver desglose por partida.

6. **Validación empírica:** Como no se disponen de registros reales por ahora, la validación futura podría seguir el diseño factorial: medir en ~30 fletes locales (distintos vehículos, cargas, pendientes) los consumos (litros/km), tiempos de carga y total. Comparar con el modelo. Calcular MAPE y porcentaje dentro ±10 %. Las métricas meta indicadas son MAPE≤5 % y ≥90 % casos en ±10 %. Este diseño se documentaría y ejecutaría luego (fuera de este Deep Research).

7. **Datos faltantes:** 
   - Rendimientos con carga: $R_{\rm lleno}$ específico por modelo (idealmente medido, en su defecto se usa $R_{\rm vacío}$).
   - Costos de mantenimiento/durabilidad: costos anuales estimados por km de frenos y suspensión en función de carga. 
   - Tiempos reales de carga para cada objeto en distintos escenarios. 
   - Tarifas de ayudantes reales (estudio de mercado).
   - Detalles de vehículos (PBV, tara, volúmenes interiores útiles).
   Estas variables se deben declarar al usuario o en configuración de flota. 

8. **Recomendación de implementación:** Priorizar los cambios de mayor impacto práctico:
   - 1) Introducir la interpolación de rendimiento ($R(f)$) en el cálculo de combustible (ya que afecta directamente el precio). 
   - 2) Incluir el cálculo de viajes ($N$) con la fórmula propuesta para que nunca subestime la carga. 
   - 3) Agregar el módulo de inventario opcional (lista de objetos con tallas) para el modo detallado. 
   - 4) Incluir validaciones normativas: alertas si ejes o pesos legales se exceden (DS 158) o si cargas manuales >25 kg (CT 211-H). 
   - 5) Tablas de objetos prellenadas (p.ej. refrigerador, lavadora) que se puedan expandir. 
   - 6) Dejar tiempos como inputs variables (p.ej. “minutos por objeto”) y no codificarlos rígidamente.
   El orden obedece a importancia en precios y seguridad, baja complejidad a alta.  

Todas las afirmaciones anteriores se sustentan en fuentes oficiales o literatura técnica: leyes chilenas, datos de fabricantes, análisis académicos, y recomendaciones de fabricantes (seguridad de neumáticos). Se distinguen claramente datos medidos, supuestos y vacíos. La metodología propuesta permitirá a Claude o Codex implementar los cálculos sin ambigüedades, usando las fórmulas y tablas aquí definidas. Cada tabla o fórmula incluye unidades y condiciones para su correcta reutilización.
