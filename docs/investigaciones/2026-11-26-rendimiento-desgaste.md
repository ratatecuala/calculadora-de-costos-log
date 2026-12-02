> **Archivo documental de Deep Research — 26-11-2026.** Refs: #12, #22, #46. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

# Rendimiento y desgaste de vehículos livianos para una calculadora de costos de transporte en Chile

**Fecha de referencia y consulta: 26-11-2026.** Investigación independiente de combustible (#20) y peajes (#21). Las etiquetas **HECHO VERIFICADO**, **ESTIMACIÓN**, **PROPUESTA** y **DATO FALTANTE** indican el nivel epistemológico del resultado, no su importancia.

## Resumen ejecutivo y fuentes primarias

**HECHO VERIFICADO.** La mejor referencia inicial disponible en Chile para rendimiento es el dato de homologación del Ministerio de Transportes/3CV difundido por el Ministerio de Energía en **Consumo Vehicular**. El reglamento dispone que los valores oficiales provienen del proceso de homologación y, desde el **1 de octubre de 2025**, las nuevas homologaciones de vehículos livianos y medianos usan WLTP/WLTC. La plataforma actual separa los vehículos WLTC de las etiquetas antiguas NEDC y cubre vehículos destinados a personas o carga con PBV inferior a 3.860 kg.

**HECHO VERIFICADO.** Estos datos son **referencias de laboratorio**, no consumos reales garantizados. El propio Ministerio indica que la homologación sirve para comparar modelos bajo condiciones controladas, mientras que el resultado efectivo depende de conducción, mantenimiento y condiciones ambientales y geográficas. Por ello, el motor no debería etiquetar un dato 3CV como “consumo real”.

**HECHO VERIFICADO.** El cambio NEDC→WLTP es material: el Ministerio/MTT lo describe como un cambio estructural hacia cifras más representativas; además, la reglamentación WLTP incorpora masa de ensayo que incluye una fracción de la carga máxima —28% para vehículos de carga en la disposición citada—. En consecuencia, no es defendible mezclar sin advertencia rendimientos NEDC históricos con rendimientos WLTP actuales ni aplicar encima un “factor de carga” universal.

**PROPUESTA.** Para la modalidad simplificada, la jerarquía defendible es: **rendimiento calibrado del propio vehículo > rendimiento homologado de la versión exacta > dato declarado por fabricante claramente rotulado > entrada manual del usuario**. Para la detallada, conservar además observaciones históricas y condiciones de uso. No aplicar multiplicadores genéricos de tráfico, carga, velocidad, pendientes o A/C al rendimiento si éste ya fue calibrado con uso real.

### Inventario auditable de fuentes

| Fuente | Qué aporta | Acceso/formato | Reutilización y límite |
|---|---|---|---|
| **Consumo Vehicular, Ministerio de Energía** | Rendimiento homologado, CIT, combustible, ciudad/carretera/mixto y etiquetas WLTC/NEDC según época.  | Web pública. El sitio histórico publica al menos un XLSX denominado `RENDIMIENTOOFICIAL08may2026.xlsx`, fechado 08-05-2026.  | **DATO FALTANTE:** no encontré en la documentación pública examinada una licencia específica que autorice inequívocamente redistribuir comercialmente el catálogo completo o las imágenes de etiquetas. Acceso público no equivale automáticamente a licencia de redistribución. |
| **3CV / Subsecretaría de Transportes** | Homologación, certificado por modelo, especificaciones principales y nómina descargable de vehículos homologados.  | Web + descarga pública de nómina. | **DATO FALTANTE:** licencia específica de reutilización de la nómina no localizada en la documentación consultada. |
| **BCN/LeyChile** | DS 61, DS 211, DS 54 y Ley de Tránsito; definición regulatoria y vigencia.  | HTML público. | Puede citarse como fuente normativa; esto no autoriza a atribuirle clasificación comercial ANAC. |
| **datos.gob.cl** | Marco de publicación de datos abiertos y metadatos de licencia. La guía del publicador advierte que las instituciones deben asignar licencias que permitan reutilización porque la sola publicidad no elimina cuestiones de derecho de autor.  | Portal CKAN, recursos descargables. Algunas guías figuran como CC Attribution.  | La licencia debe verificarse **dataset por dataset**. El texto general del portal no sustituye el metadato de licencia de cada recurso. |
| **Fabricantes/importadores chilenos** | Versión, motor, transmisión, PBV, carga y, a veces, rendimiento homologado o declarado. | HTML/PDF públicos. | **DATO FALTANTE por marca:** no debe asumirse autorización para copiar fichas, fotografías o bases completas; almacenar hechos normalizados y enlazar la fuente requiere una revisión distinta de redistribuir material protegido. |
| **ANAC** | Evidencia de ventas recientes por modelo/segmento. Octubre 2026 informa rankings de camionetas y comerciales con fuente Registro Civil.  | Informes PDF públicos. | Sirve para justificar relevancia de mercado, **no parque circulante** ni clasificación legal. |

**DATO FALTANTE.** No encontré una **API pública documentada** del Ministerio/3CV para consultar rendimiento por versión, con contrato de campos, autenticación, límites y licencia. La existencia de interfaces web o de un XLSX público no debe describirse como API. El XLSX de mayo de 2026 está enlazado públicamente, pero su contenido interno no fue utilizado aquí como si hubiera sido validado campo por campo.

**HECHO VERIFICADO.** Las categorías jurídicas tampoco son intercambiables. Para emisiones, DS 211 considera “liviano” PBV <2.700 kg y “comercial liviano” al destinado a carga dentro de ese umbral; DS 54 define “mediano” desde 2.700 hasta menos de 3.860 kg. En cambio, la licencia Clase B permite vehículos de carga hasta **3.500 kg PBV**, y sobre ese límite aparecen clases profesionales A-4/A-5. Estas fronteras responden a propósitos regulatorios distintos.

## Rendimiento, catálogo piloto y factores que lo modifican

### Catálogo verificable inicial

**HECHO VERIFICADO.** ANAC registra para enero–octubre de 2026, entre otros, Hilux 7.428 unidades, L-200 6.761 y New Ranger 4.856 en “camionetas”; y Partner 3.894, Berlingo 1.697, Porter 1.216, N400 Max 1.166 y Frontier 1.157 en “vehículos comerciales”. Esto justifica priorizar esos modelos como **ventas recientes**, pero no permite inferir el tamaño de su parque total ni que cada versión concreta represente igual proporción.

La primera carga al catálogo debería ser deliberadamente pequeña: sólo versiones cuyo cruce versión–motor–transmisión–PBV–carga–rendimiento pueda auditarse. Los `null` siguientes son intencionales.

| Versión candidata | Datos verificados al 26-11-2026 | Rendimiento utilizable | Estado |
|---|---|---|---|
| **Toyota Hilux 4x2 2.4 MT SR Diesel, MY2026** | 2.393 cc; diésel; MT 6. La tienda Toyota publica 11,7 ciudad / 15,7 carretera / 13,9 mixto.  | **DATO FALTANTE/conflicto:** otra página oficial Toyota publica para la misma denominación 11,4 / 14,5 / 13,2. No usar ningún valor automáticamente hasta resolver CIT/fecha exacta.  | Candidato por alta venta; PBV/carga exactos no quedan establecidos por las fuentes citadas. |
| **Mitsubishi L200 Katana XR 4x2 MT, 2.4 diésel** | Ficha vigente de gama: 2.4 biturbo diésel, 4x2, PBV 3.000 kg, carga 1.085 kg.  | Etiqueta oficial de esa versión: 9,4 ciudad / 14,6 carretera / 12,1 mixto, CIT MT9341E61123M03-6. Es una homologación anterior al cambio obligatorio WLTC, por lo que debe conservarse el ciclo/época.  | **HECHO VERIFICADO**, con advertencia NEDC/época. |
| **Ford Ranger XL 2.0L Turbo Diesel Cabina Doble 4x2 MT** | MT6, carga 1.058 kg, PBV 3.100 kg, peso neto 2.042 kg.  | Fabricante publica 13,7 km/L mixto homologado; ciudad y carretera exactos: **null**.  | **HECHO VERIFICADO** parcial. |
| **Peugeot Partner BlueHDi 100** | Fabricante publica carga “hasta 1.000 kg” y consumo “hasta 20,7 km/L”.  | No es suficiente para poblar una versión exacta: faltan carrocería/transmisión/CIT asociado en esta evidencia. | **DATO FALTANTE** para incorporación automática; mantener como candidato. |
| **Hyundai Porter 2.5 CRDi 6MT GLS, pick-up/camioneta** | PBV 3.050 kg y capacidad sobre pick-up hasta 1.294 kg; fabricante distingue también versión chasis.  | Hyundai muestra 7,4 ciudad / 11,4 carretera a nivel de modelo, sin quedar inequívocamente unido en la página citada a la variante exacta de carrocería.  | **HECHO VERIFICADO** para PBV/carga; rendimiento sólo referencia de modelo. |
| **Chevrolet N400 Max 1.5L MT** | Ficha Chevrolet: gasolina, 1.5L, 720 kg carga, PBV 1.920 kg. La ficha PDF indexada indica MT5.  | Rendimiento exacto: **null**. Además, la página HTML actual dice MT6, generando conflicto con la ficha PDF.  | **DATO FALTANTE/conflicto** de versión/año; no normalizar transmisión hasta resolver fecha/model year. |
| **Kia Frontier 2.5 diésel 6MT, chasis cabina** | Ficha 2026: 2.497 cc, diésel, 6MT, PBV 3.240 kg y capacidad sobre chasis 1.660 kg.  | Kia publicita “hasta 11,4 km/L”; no usar ese máximo como ciudad ni como promedio de la variante sin CIT exacto.  | **HECHO VERIFICADO** para especificaciones; rendimiento desagregado **null**. |
| **Kia Frontier 2.5 diésel 6MT, doble cabina pick-up** | La misma ficha identifica PBV 3.360 kg; la interpretación de “capacidad sobre chasis” y peso del pick-up requiere conservar ambos campos sin convertirlos en una carga útil inventada.  | Rendimiento desagregado de esta versión: **DATO FALTANTE** en la evidencia utilizada. | Candidato diferenciado, no fusionar con chasis cabina. |

**PROPUESTA.** Este piloto de ocho versiones es preferible a forzar 10–15 registros incompletos. GWM Poer, Maxus T60, Citroën Berlingo, Foton TM3/TM5, Sprinter, Boxer y otros modelos del ranking ANAC pueden entrar en una segunda tanda sólo cuando cada campo exigido tenga fuente/fecha o `null`. El objetivo del catálogo debe ser **trazabilidad**, no llenar una cuota arbitraria de modelos. La selección por ventas se apoya en el ranking ANAC, pero no prueba parque circulante.

**DATO FALTANTE.** El **Chery Tiggo 3 1.6 año 2016** debe mantenerse exclusivamente como vehículo experimental del propietario. Sin identificación inequívoca de versión, transmisión y CIT, no corresponde asignarle valores de otra variante ni usarlo para representar transporte comercial.

### Qué factores cambian el consumo

**HECHO VERIFICADO.** La evidencia internacional confirma que el consumo cambia sustancialmente con el régimen de uso, pero también confirma que los efectos son dependientes del vehículo. ORNL probó 74 vehículos ligeros a velocidades estacionarias de 50–80 mph; el promedio cayó 12,4% al pasar de 50 a 60 mph, otro 14% de 60 a 70 y 15,4% de 70 a 80 mph. La muestra era principalmente de vehículos gasolina MY2003–2012 y sólo incluía un diésel, por lo que esos porcentajes **no deben transferirse como factores al parque chileno**.

**HECHO VERIFICADO.** Para carga, aerodinámica y presión de neumáticos, un experimento ORNL con sólo un sedán y un SUV encontró efectos desde pequeños hasta muy altos dependiendo de configuración: un portaequipaje de techo llegó a penalizaciones de 25–27% a alta velocidad, mientras un portacarga posterior similar tuvo efectos pequeños; neumáticos desinflados variaron entre efectos casi nulos y aproximadamente 10% según caso. Esto demuestra precisamente por qué un multiplicador único de “carga” sería metodológicamente incorrecto.

**HECHO VERIFICADO.** El aire acondicionado tampoco tiene un porcentaje universal. Ensayos ORNL con un Ford Explorer 2009 y Toyota Corolla 2009 mostraron penalización dependiente de velocidad, vehículo y carga del compresor; incluso la comparación A/C versus ventanas abiertas cambia a velocidades altas. La transferencia directa de esa magnitud a camionetas/furgones chilenos modernos no es defendible.

**HECHO VERIFICADO.** Congestión y ralentí cambian el denominador: durante ralentí se consume combustible con kilómetros prácticamente nulos. Un estudio operacional ORNL de camiones medianos encontró que los intervalos de 0–5 minutos —congestión/señales— concentraron 61% del tiempo de ralentí y 50% del combustible consumido al ralentí en los camiones combinados estudiados. Ese estudio utilizó vehículos Clase 6/7 estadounidenses, por lo que la cifra describe esa operación y **no un porcentaje aplicable a furgones chilenos**.

**HECHO VERIFICADO.** Pendiente, velocidad y peso interactúan. Un estudio de camiones Clase 8 observó relaciones no lineales entre peso, velocidad y rendimiento, con comportamiento distinto en terreno plano y pendientes de 1–3%. Por tamaño y masa, esos resultados no permiten parametrizar directamente un flete liviano chileno, pero sí invalidan la idea de sumar factores independientes “+x% carga +y% pendiente”.

**DATO FALTANTE.** No localicé evidencia chilena primaria suficiente para fijar porcentajes generales por antigüedad, estado mecánico, carga, pendiente, congestión o A/C para automóviles, camionetas, furgones y camiones livianos. El Ministerio sólo establece cualitativamente que mantenimiento, hábitos y geografía modifican el rendimiento real.

**PROPUESTA.** Para el motor actual: **no agregar factores de carga, velocidad, A/C, pendiente ni antigüedad**. El rendimiento homologado debe ser un punto inicial; cuando exista calibración real del vehículo, ésta ya incorpora la mezcla efectiva de congestión, carga, estilo, clima y estado mecánico observada durante el período. Aplicar nuevamente factores produciría riesgo de doble contabilización.

## Calibración con recargas parciales e incertidumbre

**HECHO VERIFICADO.** El Ministerio de Energía recomienda el método lleno-a-lleno: llenar completamente, registrar TRIP/odómetro, volver a llenar, registrar litros y distancia y calcular km/l. Esa metodología mide el consumo **del intervalo entre dos estados de llenado comparables**, no de un viaje aislado.

| Método | Qué mide realmente | Principal incertidumbre | Uso recomendado |
|---|---|---|---|
| **A. Lleno a lleno** | Litros repuestos entre dos niveles terminales aproximadamente equivalentes y km recorridos. | Diferencia de corte de surtidor, inclinación, temperatura/espuma y odómetro. | **HECHO VERIFICADO / preferido** para una calibración simple periódica. Ministerio lo documenta oficialmente.  |
| **B. Parciales + inventario inicial/final conocido** | Balance físico del período: `consumo = inventario inicial + compras − inventario final ± ajustes documentados`. | Medir litros reales remanentes suele ser difícil; un indicador de tablero no debe convertirse a litros sin curva validada. | **PROPUESTA** válida sólo cuando inventario inicial/final sea medible con incertidumbre conocida. |
| **C. Acumulado prolongado** | Consumo promedio de un intervalo largo, usando todas las compras y estados de borde. | Errores en compras omitidas y nivel inicial/final; no permite atribuir directamente litros a cada viaje. | **PROPUESTA preferida para usuarios de cargas parciales habituales**. Al aumentar litros totales del período, el efecto relativo del error de borde disminuye. |
| **D. Indicador del tablero** | Estimación generada por el vehículo; el algoritmo puede ser propietario. | Sesgo y redondeo específicos por vehículo. | **ESTIMACIÓN** hasta validarla contra un método independiente. Puede ser útil como señal, no como verdad de referencia. |
| **E. OBD-II/CAN** | Variables y/o estimaciones electrónicas de flujo/consumo. | Disponibilidad de PIDs y sesgo específico del vehículo. | **Futuro**. En dos vehículos, un estudio SAE encontró que PIDs estándar subestimaban aproximadamente 3% y 13%; algoritmos específicos consiguieron consumo acumulado dentro de 3% del dinamómetro. Otro estudio en vehículos medianos/pesados encontró buenas diferencias relativas entre ciclos pero sesgo absoluto variable por vehículo.  |

**HECHO VERIFICADO.** Una recarga de $20.000 o $30.000 no identifica por sí misma litros consumidos: sólo registra un desembolso. Incluso con litros comprados conocidos, esos litros se incorporan al inventario del estanque y no son necesariamente los litros consumidos desde la recarga anterior. El único caso en que la segunda carga puede aproximar directamente lo consumido entre cargas es el lleno-a-lleno bajo estados terminales comparables, que es justamente la metodología publicada por el Ministerio.

**PROPUESTA.** Para cargas parciales normales, guardar cada evento `{fecha, litros, CLP, odómetro/TRIP, llenoSíNo}` y cerrar un **intervalo de calibración** cuando exista un punto de inventario suficientemente comparable. Si no existe, acumular datos pero mantener el rendimiento como “no calibrado”. Nunca inventar litros faltantes a partir de un monto sin precio unitario verificable.

**PROPUESTA.** La incertidumbre debe expresarse en las unidades originales. Si un intervalo recorrió \(D\) km y consumió \(L\) litros, \(R=D/L\). La incertidumbre del rendimiento depende conjuntamente de la incertidumbre de distancia y de litros; por eso un intervalo corto con pocos litros es más sensible a un error fijo de llenado que uno largo. No hay un mínimo universal de 300 km defendible sin conocer la variabilidad real y la precisión de medición del vehículo/surtidor.

**DATO FALTANTE.** La propuesta previa de “≥300 km y ≤10% autos / ≤15% carga” no queda validada por las fuentes revisadas como regla universal. Puede convertirse en hipótesis de diseño, pero su suficiencia debe comprobarse empíricamente.

**PROPUESTA.** Separar dos etapas. **Calibración:** usar intervalos iniciales para estimar el rendimiento personalizado o su distribución. **Validación:** congelar esa estimación y evaluarla en intervalos posteriores no usados para ajustarla. Los viajes contenidos dentro de un mismo intervalo de combustible comparten la misma referencia de litros; por tanto, no son observaciones independientes de consumo. Si se reparten litros entre viajes mediante km, tiempo o alguna regla, ese reparto es una **asignación estimada**, no una medición por viaje.

## Desgaste, mantención y reserva económica por kilómetro

**HECHO VERIFICADO.** Las mantenciones programadas pueden convertirse en una **reserva económica por km**, pero sólo si se conserva el plan que las genera. Toyota publica para Hilux mantenciones prepagadas de $254.990 a 10.000 km, $322.995 a 20.000 y $254.990 a 30.000; Toyota indica que la mantención prepagada incluye IVA, repuestos, insumos y mano de obra, pero excluye reparaciones y piezas fuera del plan.

**ESTIMACIÓN.** Sobre esos tres primeros servicios, la reserva aritmética es **$27,77 CLP/km** hasta 30.000 km. No es un “costo de desgaste universal de Hilux”: es la amortización de esos paquetes específicos, a esos precios y horizonte, y no incluye neumáticos, reparaciones extraordinarias ni depreciación.

**HECHO VERIFICADO.** Peugeot publica para Partner MCA 2026 servicios cada **10.000 km o un año**, con precios sugeridos IVA incluido entre 10.000 y 100.000 km. La suma de esa secuencia equivale a **$46,49 CLP/km** sobre los primeros 100.000 km si todos los servicios se ejecutan al kilometraje indicado. Como cada servicio también posee gatillo temporal, un vehículo que recorra poco puede incurrir en mantenimiento antes de llegar al kilometraje, por lo que una transformación puramente $/km puede subestimar su costo.

| Concepto | Tratamiento defendible | Riesgo de duplicación |
|---|---|---|
| **Aceite, filtros y operaciones incluidas en plan oficial** | Incorporarlas dentro de la reserva del servicio programado cuando el paquete las incluya. | No sumar nuevamente aceite/filtros individualmente si ya están en el paquete. Toyota explicita que MPP incluye repuestos, insumos y mano de obra.  |
| **Neumáticos** | `costo neto del juego instalado / vida realmente observada en km`, o referencia comercial verificable + vida documentada para ese producto/uso. | No existe en las fuentes revisadas una vida universal defendible por clase de vehículo. **DATO FALTANTE** para un default general. |
| **Pastillas/discos/tambores** | Personalizar con historial real o intervalo explícito del fabricante cuando exista. Toyota trata frenos como elementos a inspeccionar en mantenimiento, no demuestra con ello un kilometraje fijo de reemplazo.  | No asumir que “inspección cada 10.000 km” significa “cambio cada 10.000 km”. |
| **Averías extraordinarias** | Mantener fuera del desgaste ordinario simplificado; en detallada registrar desembolso real o una reserva separada explícitamente modelada. | Meterlas dentro de “mantención/km” y luego volver a registrar la reparación. |
| **Depreciación** | Partida económica separada basada en pérdida de valor/uso; no es un desembolso de mantenimiento. | No sumar el mismo deterioro físico dentro de depreciación y “desgaste general” sin definición. |
| **Gastos fijos** | Fuera del desgaste/km; asignación temporal o según metodología económica aprobada. | Convertir todo a km puede ocultar seguros/permisos/otros costos independientes de uso. |

**PROPUESTA.** La **modalidad simplificada** puede defender razonablemente dos reservas sólo cuando existan datos suficientes: `mantención programada/km` y `neumáticos/km`. Frenos podrían incorporarse únicamente tras acumular historial propio o una fuente específica de vida/costo. Cuando falte uno, debe mostrarse **“no incluido por falta de datos”**, no reemplazarlo por un supuesto típico.

**PROPUESTA.** La **modalidad detallada** debe separar como mínimo: combustible; mantenimiento programado; neumáticos; frenos/consumibles; reparaciones extraordinarias; depreciación; fijos; y cualquier remuneración/meta económica definida por el proyecto. Una reserva $/km no debe mostrarse como desembolso ya realizado.

## Protocolo de precisión para las dos modalidades

**PROPUESTA.** Antes de evaluar el 10%, debe fijarse **qué afirmación significa “error máximo 10%”**. Un conjunto finito de viajes puede demostrar como máximo que el **máximo observado** fue ≤10% en esa muestra. No demuestra que todo viaje futuro de la población tendrá error ≤10%. Si se pretende una afirmación probabilística, hay que predefinir si el criterio será, por ejemplo, un percentil, una proporción de casos dentro de ±10% o un intervalo de confianza sobre una métrica. Ninguno de esos umbrales debe aprobarse automáticamente en esta investigación.

Para cada unidad de validación con referencia \(Y_i>0\), usar:

\[
e_i=\widehat{Y_i}-Y_i
\]

\[
error\ relativo_i=100\frac{\widehat{Y_i}-Y_i}{Y_i}
\]

\[
error\ absoluto\ relativo_i=100\frac{|\widehat{Y_i}-Y_i|}{Y_i}
\]

La convención anterior hace que **error firmado negativo = subestimación**. Si \(Y_i=0\), el error relativo es indefinido y debe reportarse error absoluto en CLP, no forzar cero ni infinito.

**PROPUESTA — modalidad simplificada.** La referencia de validación debe corresponder exactamente al alcance prometido por la modalidad: si ésta estima sólo ciertos costos operativos, no compararla contra un “costo económico integral” que incluya partidas que deliberadamente no calcula. Medir por separado error del combustible, error de cada reserva de desgaste disponible, error total cubierto y **porcentaje de cobertura económica**. Un viaje con partidas desconocidas debe quedar marcado como cobertura parcial.

**PROPUESTA — modalidad detallada.** Comparar el total contra costos observados/documentados cuando existan, manteniendo separadas las asignaciones. Un pago de mantenimiento de período puede ser observado; asignar una fracción de ese pago a un viaje individual es estimado. La depreciación y reservas no son pagos observados. La remuneración objetivo `R`, según la definición del proyecto, debe evaluarse como **meta**, no como costo o pago empírico.

**PROPUESTA.** La unidad estadística debe corresponder a cómo se mide el dato. El consumo lleno-a-lleno se valida por **intervalo de combustible**; varios viajes dentro de ese intervalo forman un clúster dependiente. Para evaluar generalización a usuarios nuevos, separar vehículos completos entre ajuste y validación; para evaluar personalización de un mismo vehículo, usar corte temporal: pasado para calibrar, futuro para validar. No mezclar observaciones del mismo intervalo entre ambos conjuntos.

**PROPUESTA.** Reportar al menos: MAE en CLP, mediana y percentiles del error absoluto relativo, media/mediana del error firmado, fracción de casos subestimados, error total agregado en CLP, cobertura de partidas y bandas de incertidumbre. El tamaño muestral se debe justificar desde la precisión deseada y la variabilidad observada; no existe evidencia para declarar universalmente “30 viajes” o “3 vehículos por categoría” como suficientes.

**HECHO VERIFICADO.** Los rendimientos homologados no constituyen una validación independiente de consumo real porque son ensayos de laboratorio referenciales.  **PROPUESTA.** Tampoco cuentan como validación empírica los casos sintéticos, el recálculo con el mismo motor o tests que sólo verifican aritmética.

### Condiciones mínimas para poder decir “cumple 10%”

La afirmación sólo sería defendible cuando estén previamente sellados: alcance económico; unidad de validación; referencia independiente; tratamiento de faltantes y ceros; criterio exacto del 10%; muestra de validación independiente; manejo de dependencia por vehículo/intervalo; y nivel de incertidumbre. Además debe publicarse si el resultado corresponde a **máximo observado**, **percentil**, **proporción dentro de ±10%** o algún otro estimando. Sin esa definición, **DATO FALTANTE: el objetivo del 10% aún no es una afirmación estadísticamente comprobable**.

## Experiencia de usuario y arquitectura de datos

**PROPUESTA.** En simplificada, pedir inicialmente sólo: vehículo/versión si está en catálogo, combustible, distancia y precio de combustible ya contemplado por el motor. Mostrar “Referencia homologada: X km/L, ciclo y fecha” y permitir editarla manualmente. Una vez elegido el vehículo, no volver a pedirlo en cada cálculo.

**PROPUESTA.** La personalización puede ser progresiva: primero odómetro/TRIP; luego cargas con litros y CLP; luego marcar opcionalmente “estanque lleno”; después ofrecer una calibración cuando exista un intervalo válido. Fotografías de tablero o comprobantes deben ser opcionales y no requieren OCR para aportar trazabilidad. El valor calibrado nunca debe sobrescribir el valor homologado: ambos deben convivir como `referencia` y `personalizado`.

**PROPUESTA.** Para un usuario que siempre carga montos parciales, el mensaje correcto es “todavía estamos acumulando evidencia”, no pedirle que cambie todo su hábito. Un lleno-a-lleno ocasional puede cerrar una ventana de calibración; si nunca ocurre, el sistema puede registrar datos pero no declarar consumo observado sin conocer los inventarios de borde.

**PROPUESTA.** Modelo lógico mínimo, sin implementación:

| Entidad | Campos críticos |
|---|---|
| `catalogVehicleVersion` | `catalogId`, marca, modelo, generación/años, versión, combustible, motor, transmisión, tracción, PBV, carga, clase regulatoria; **cada campo** con fuente, fecha y `null` explícito. |
| `performanceReference` | urbano/carretera/mixto, unidad, ciclo NEDC/WLTP, tipo `HOMOLOGATED / MANUFACTURER_DECLARED / MEASURED / ESTIMATED`, CIT, fecha homologación, URL, licencia/reuseStatus y limitaciones. |
| `maintenanceReference` | servicio/componente, km, meses, condición severa si aplica, precio CLP, fecha del precio, IVA, mano de obra incluida/no conocida, fuente y alcance. |
| `userVehicleProfile` | copia ajustable del catálogo; nunca modifica el catálogo maestro. |
| `fuelEvent` | fecha, litros, CLP, odómetro/TRIP, lleno sí/no, evidencia opcional y precisión conocida. |
| `measurementInterval` | bordes, distancia, compras, inventarios si existen, litros medidos/balanceados, incertidumbre, método A–E. |
| `estimateSnapshot` | `catalogId`, `catalogDataVersion`, referencias utilizadas, valores personalizados y versión del motor para reconstruir una cotización histórica. |

**PROPUESTA.** El catálogo debe ser de sólo lectura para el usuario y versionado. Una actualización futura crea una nueva versión; no modifica cotizaciones históricas ni sobrescribe la copia personalizada. Los datos medidos deben ser inmutables salvo corrección explícita auditada; los resultados recalculados se guardan aparte.

**HECHO VERIFICADO.** A 26-11-2026 sigue siendo relevante diseñar bajo la legislación de datos personales vigente y preparar la transición normativa. La Ley 21.855, publicada el **23-11-2026**, acaba de postergar la entrada en vigor de la reforma de protección de datos de la Ley 21.719 hasta el **15 de octubre de 2027**. Por tanto, documentación anterior que aún diga “1 de diciembre de 2026” ya quedó desactualizada.

**PROPUESTA.** Fotos, patentes, ubicación y cronologías de viajes deben minimizarse. Para calibrar combustible no es necesaria la ubicación GPS; no recolectarla por defecto. Para una herramienta de medición local, conservar localmente aquello que no necesite sincronización reduce exposición. Si se sincronizan fotos o identificadores, deben existir finalidad, retención y controles de acceso definidos conforme al marco aplicable.

## Riesgos, datos faltantes y decisión recomendada

**HECHO VERIFICADO.** El principal riesgo de calidad del catálogo no es la falta absoluta de datos, sino **la identidad de versión**. Toyota publica dos juegos distintos de rendimiento para una Hilux con la misma denominación comercial; Chevrolet presenta una discrepancia MT5/MT6 entre ficha y web actual. Esto demuestra que marca+modelo no basta: la clave debe incluir generación/año, versión, motor/transmisión y, cuando sea posible, CIT.

**DATO FALTANTE.** No quedó verificada una licencia general que permita copiar y redistribuir el catálogo completo de Consumo Vehicular ni fichas de fabricantes. Tampoco se encontró API pública documentada del 3CV/Ministerio para esta tarea. Antes de publicar datos derivados a escala debe registrarse `license/reuseStatus` por fuente; “públicamente accesible” no debe convertirse en “libremente reutilizable”. La propia guía de datos.gob.cl explica por qué la licencia explícita importa.

**DATO FALTANTE.** No hay evidencia suficiente para defaults universales chilenos de vida de neumáticos, frenos, efecto de carga, congestión, A/C, pendiente, antigüedad o condición mecánica. Tampoco existe base para convertir las propuestas previas de tamaño de muestra en criterios aprobados.

**PROPUESTA.** La incorporación al motor económico debería autorizarse sólo después de una revisión campo por campo y con tres puertas distintas: **catálogo** —versión inequívoca y trazabilidad—; **economía** —definición sin duplicaciones de mantenimiento/desgaste/depreciación—; **validación** —protocolo estadístico del 10% previamente acordado. Ningún dato de esta investigación requiere cambiar hoy el motor actual.

**PROPUESTA.** Para la modalidad simplificada, la configuración más defendible hoy es rendimiento homologado claramente rotulado + entrada manual + calibración progresiva, y una reserva de mantenimiento sólo cuando exista plan/precio verificable; cualquier desgaste sin respaldo queda visible como faltante. Para la detallada, añadir costos e historial propios sin sobrescribir referencias ni presentar reservas/asignaciones como pagos observados.

### Criterios de aceptación para una futura incorporación

1. Cada versión tiene clave inequívoca y cada campo posee `fuente + fecha + tipo de dato + ciclo cuando aplique`, o `null`.
2. NEDC y WLTP jamás se mezclan sin registrar ciclo; rendimiento homologado, fabricante, medido y estimado son categorías diferentes.
3. La calibración de combustible utiliza intervalos físicos válidos; recargas parciales no se interpretan como consumo aislado.
4. Ningún factor de carga, velocidad, tráfico, A/C o pendiente se incorpora por defecto sin evidencia específica y aprobación.
5. Mantenimiento empaquetado no duplica piezas/aceite/filtros; reparaciones, depreciación y fijos permanecen separados.
6. El objetivo del 10% tiene definición estadística previa y conjunto de validación independiente.
7. La licencia/reutilización se registra por fuente y no se infiere de la mera accesibilidad pública.
8. Chery Tiggo 3 1.6 2016 permanece exclusivamente en el conjunto experimental del propietario hasta identificar versión exacta.

## Bibliografía y trazabilidad

**Fuentes chilenas primarias consultadas el 26-11-2026:** Ministerio de Energía, *Consumo Vehicular*, `https://www.consumovehicular.cl/`; plataforma histórica y actualización XLSX de 08-05-2026, `https://consumovehicular.minenergia.cl/node/11095`; Subsecretaría de Transportes/3CV, homologación de vehículos livianos y medianos, `https://www.subtrans.gob.cl/3cv/homologacion-de-vehiculos-livianos-medianos-y-motocicletas/`; BCN LeyChile, Decreto 61, Decreto 211, Decreto 54 y DFL 1/Ley de Tránsito.

**Mercado y fabricantes consultados el 26-11-2026:** ANAC, *Informe Sector Automotor Octubre 2026*, publicado en noviembre de 2026, `https://www.anac.cl/wp-content/uploads/2026/11/ANAC-Mercado-Automotor-Octubre-2026.pdf`; Ford Chile Ranger XL; Toyota Chile Hilux; Mitsubishi Motors Chile L200; Peugeot Chile Partner; Hyundai Chile Porter; Chevrolet Chile N400 Max; Kia Chile Frontier.

**Mantención consultada el 26-11-2026:** Toyota Chile, mantenimiento Hilux y condiciones de MPP, `https://toyota.cl/modelos/pickup/hilux/` y Tienda Toyota; Peugeot Chile, *Mantenciones Prepagadas*, `https://www.peugeot.cl/servicio-y-mantenimiento/mantenimiento-de-mi-vehiculo/mantenciones-prepagadas.html`.

**Datos abiertos y reutilización consultados el 26-11-2026:** Portal Datos Abiertos, guías de publicador/reutilizador y metadatos de licencia, `https://datos.gob.cl/`. La guía del publicador enfatiza asignar licencia de reutilización; las propias guías figuran con licencia CC Attribution, lo que no implica automáticamente la misma licencia para otros datasets.

**Fuentes técnicas internacionales consultadas el 26-11-2026:** Oak Ridge National Laboratory, Thomas et al., 2013, velocidad/rendimiento de 74 vehículos; Thomas, Huff y West, 2014, presión de neumáticos y configuraciones aerodinámicas; Huff, West y Thomas, 2013, uso de A/C; ORNL Medium Truck Duty Cycle, 2011–2012; SAE 2014-01-1623 para consumo inferido por OBD; SAE 2017-01-0901 para consumo CAN en medianos/pesados. Su uso en este informe es exclusivamente para demostrar dependencia de condiciones y límites metodológicos, no para importar coeficientes al parque chileno.

**Normativa de privacidad verificada al 26-11-2026:** BCN, Ley 21.855 publicada 23-11-2026, que fija el **15-10-2027** como nueva entrada en vigor de la reforma de Ley 21.719, `https://www.bcn.cl/leychile/navegar?idNorma=1230520`.
