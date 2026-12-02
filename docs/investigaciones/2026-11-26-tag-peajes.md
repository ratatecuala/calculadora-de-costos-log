> **Archivo documental de Deep Research — 26-11-2026.** Refs: #21. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

# Investigación técnica: TAG, autopistas y peajes para una calculadora de costos de transporte en Chile

**Fecha de consulta:** 26 de noviembre de 2026.
**Ámbito:** calculadora web gratuita para fletes livianos en Chile; arquitectura React + TypeScript + Cloudflare + Supabase; Issue #21; sin implementación ni activación de servicios.

## Resumen ejecutivo y decisión recomendada

**HECHO VERIFICADO.** La Dirección General de Concesiones del MOP mantiene una página oficial de **“Peajes y Pórticos”** con documentos tarifarios 2026 para autopistas urbanas de Santiago, Ruta 5 Norte, Ruta 5 Sur y rutas transversales. La fuente cubre, entre otras, Autopista Central, Vespucio Norte, Vespucio Sur, AVO I, Túnel San Cristóbal, Acceso Nororiente, Acceso al Aeropuerto, Costanera Norte, Santiago–Los Vilos, Santiago–Talca, Ruta 68, Ruta 78 y múltiples concesiones regionales. La mayoría de los documentos vigentes están fechados enero de 2026, pero existen excepciones, como Costanera Norte, publicada con actualización de julio de 2026. Esto invalida una estrategia que suponga una única actualización anual universal.

**HECHO VERIFICADO.** El MOP también expone una capa geoespacial oficial ArcGIS REST denominada **“Puntos de Cobro”**, con geometría puntual y campos para concesión, plaza, identificador de peaje, tipo de peaje, sentido, latitud, longitud, región, provincia, comuna, kilometraje y fecha de actualización. La documentación declara consultas JSON, lo que hace viable usar coordenadas oficiales como base de un catálogo propio de pórticos.

**HECHO VERIFICADO.** No se identificó, dentro de las fuentes oficiales revisadas, una API pública documentada que entregue directamente el **importe tarifario vigente** de cada pórtico según fecha, hora, sentido y categoría. Las tarifas oficiales aparecen principalmente en PDFs/tablas de la DGC; la capa ArcGIS aporta ubicación y metadatos, no una matriz tarifaria 2026 completa. Por tanto, una solución gratuita que calcule importes automáticamente necesita mantener un dataset tarifario propio versionado a partir de fuentes oficiales.

**PROPUESTA.** Para #10 y la v1, mantener el modelo manual actual, pero evolucionarlo hacia **A: ingreso manual asistido** y después **B: selección manual de pórticos con cálculo automático**. La alternativa C —detección automática por recorrido— debe quedar para una fase posterior. Esta decisión maximiza trazabilidad, puede mantener costo incremental de datos en $0 CLP y evita introducir ahora una dependencia de Google o de APIs comerciales cuya cobertura, licenciamiento o precio no cumplen simultáneamente los objetivos de gratuidad y precisión.

**DATO FALTANTE.** La cobertura de importes de peajes de Google Routes para Chile **no quedó demostrada**. La documentación vigente dice que la función existe sólo en ubicaciones seleccionadas y remite a la enumeración de pases soportados; a 18 de noviembre de 2026 esa enumeración incluye Argentina, Brasil, México y otros países, pero no un pase TAG chileno. La ausencia del pase chileno no prueba por sí sola que Google no detecte peajes en Chile, pero tampoco existe evidencia suficiente para afirmar que entregue precios TAG correctos aquí. No se realizaron llamadas autenticadas porque el Issue #9 y la solicitud del usuario lo prohíben.

**HECHO VERIFICADO.** Google factura las solicitudes que calculan peajes como **Compute Routes Enterprise**. Su lista vigente asigna 1.000 eventos mensuales gratuitos y luego USD 15 por 1.000 hasta 100.000 eventos mensuales. Por lo tanto, la afirmación económica del comentario del Issue #21 queda confirmada documentalmente, aunque la cobertura chilena sigue sin confirmarse.

**HECHO VERIFICADO.** Además, Google advierte que `estimatedPrice` corresponde a vehículos **no comerciales** y puede diferir para vehículos comerciales. Esto constituye una limitación material para una calculadora orientada a fletes, aun si en el futuro se confirmara cobertura territorial de Chile.

**Recomendación para #10:** conservar los tres estados ya adoptados por el proyecto —**monto conocido, cero declarado, desconocido**—; nunca convertir ausencia de tarifa en $0. Incorporar catálogo oficial de concesiones/pórticos y tarifas versionadas progresivamente. El cálculo automático por ruta debe considerarse experimental hasta validar cobertura, categoría vehicular y precisión económica contra movimientos TAG reales.

## Fuentes oficiales, cobertura y granularidad tarifaria

La DGC es la fuente primaria más completa encontrada para tarifas vigentes. Su página de 2026 separa concesiones urbanas, Ruta 5 Norte, Ruta 5 Sur y rutas transversales. En la categoría urbana aparecen Autopista Central, Vespucio Norte, Vespucio Sur, AVO I, Túnel San Cristóbal, Acceso Nororiente, Acceso Vial Aeropuerto, Puente Industrial y Costanera Norte. En Ruta 5 Norte aparecen Vallenar–Caldera, La Serena–Vallenar, Los Vilos–La Serena y Santiago–Los Vilos; la sección Ruta 5 Sur comprende desde Santiago–Talca hasta Puerto Montt–Pargua; y las transversales incluyen concesiones como Antofagasta, Acceso Iquique, Rutas del Loa, Ruta 43, Nogales–Puchuncaví, Ruta 60 CH, Los Libertadores, Ruta 68, Ruta 78, Red Vial Litoral Central, Variante Melipilla, Ruta 66, Ruta del Itata, Ruta Interportuaria, Concepción–Cabrero, Ruta 160 y Ruta Nahuelbuta. Consulta: 26-11-2026.

| Aspecto | Resultado |
|---|---|
| Tarifas actuales | **HECHO VERIFICADO:** PDFs/tablas oficiales DGC 2026.  |
| Histórico | **HECHO VERIFICADO parcial:** existen informes y resoluciones históricas por concesión, pero no se encontró un API histórico homogéneo. La conservación propia de cada versión es necesaria para cotizaciones reproducibles.  |
| Coordenadas | **HECHO VERIFICADO:** capa oficial ArcGIS de puntos de cobro con `LAT`, `LONG`, `SENTIDO_TRA`, `TIPO_PEAJE` y `FECHA_ACTUALIZACION`.  |
| Tipos de cobro | **HECHO VERIFICADO:** la infraestructura DGC distingue puntos electrónicos, laterales y troncales.  |
| Horario | **HECHO VERIFICADO:** puede cambiar entre fuera de punta, punta y saturación según concesión y pórtico.  |
| Sentido | **HECHO VERIFICADO:** puede alterar horarios y pórticos aplicables; la DGC mantiene explícitamente el sentido en geodatos y tablas.  |
| Categoría | **HECHO VERIFICADO:** no existe una taxonomía uniforme nacional suficiente para mapear simplemente “furgón/camioneta/camión liviano”; las definiciones varían entre concesiones.  |

Autopista Central demuestra la complejidad. Su tabla 2026 define TBFP como tarifa base fuera de punta, TBP como tarifa base punta y TS como tarifa de saturación. Agrupa categorías 1 y 4 como motos, autos y camionetas; categoría 2 como buses y camiones; y categoría 3 como camiones con remolque. Los horarios varían incluso entre pórticos contiguos y según sentido.

Por ejemplo, el PA3 La Capilla–Colón, sentido sur-norte, cobra a categorías 1/4 CLP 585,09 fuera de punta, CLP 1.170,18 en punta y CLP 1.755,28 en saturación; para categoría 2 los respectivos valores son CLP 1.170,18, 2.340,37 y 3.510,56. El período de saturación laboral es 07:00–07:30 y el de punta laboral 06:30–07:00 y 07:30–08:00.

El PA14 Río Mapocho–Alameda, sentido norte-sur, utiliza otra programación: saturación laboral 10:00–10:30, 11:00–11:30, 15:30–16:00 y 19:30–20:00; punta laboral en varios bloques distintos. Por tanto, **inferir tarifa sólo desde distancia o desde nombre de autopista no alcanza**: el motor necesita como mínimo pórtico, sentido, fecha/hora local y categoría.

Las categorías cambian entre concesiones. Santiago–Los Vilos 2026 clasifica “autos y camionetas con o sin remolque”, “buses y camiones”, “buses y camiones con remolque” y motos en una de sus tablas; en otros puntos distingue buses/camiones de dos ejes de buses/camiones de más de dos ejes.  Ruta 78, en cambio, declara siete categorías: motos; autos/camionetas; autos/camionetas con remolque; buses de dos ejes/casas rodantes; camiones de dos ejes; buses de más de dos ejes; y camiones de más de dos ejes y otros vehículos sobredimensionados.

**PROPUESTA.** El proyecto no debería almacenar una única propiedad global `tipoVehiculo = camioneta`. Debe mantener una descripción física del vehículo —al menos número de ejes, remolque sí/no y clase declarada— y una **regla de mapeo independiente por concesión/version tarifaria**.

Sobre actualizaciones, la DGC indica que las tarifas se rigen por cada contrato y pueden depender del tramo, horario, tipo de día y categoría; los reajustes derivan de las fórmulas contractuales.  En 2019 el MOP acordó eliminar el factor adicional de 3,5% en Autopista Central, Costanera Norte, Vespucio Sur y Vespucio Norte, dejando reajuste anual según IPC para esas concesiones.  Sin embargo, Ruta 78 reajustó el 1 de enero de 2026 un 4,44%, correspondiente al IPC noviembre 2024–noviembre 2025 más 1% adicional contractual.

La afirmación previa de “promedio +3,4% en 2026” **no pudo verificarse en una publicación oficial** y debe permanecer como **DATO FALTANTE**. No debe incorporarse como regla de negocio.

Además, el 12 de octubre de 2026 el MOP anunció un acuerdo para rebajar Autopista Central en 10% fuera de punta y 25% en períodos punta/saturación, sujeto aún al proceso administrativo descrito por el propio MOP. Esto ilustra por qué debe existir `valid_from`/`valid_to` y por qué no se deben sobrescribir tarifas históricas.

## APIs, geodatos, Google y servicios externos

La mejor interfaz oficial automatizable identificada es la capa ArcGIS REST del MOP, no una API tarifaria. El layer `Puntos de Cobro` es `Feature Layer`, acepta consultas JSON, limita cada respuesta a 1.000 registros y entrega identificadores, concesión, plaza, tipo, sentido y coordenadas. Consulta documental: 26-11-2026.

**HECHO VERIFICADO documental / DATO FALTANTE operativo.** La documentación de la capa está públicamente accesible, pero en esta investigación no se logró ejecutar una respuesta JSON completa del endpoint de consulta debido a las restricciones del entorno de investigación. No debe afirmarse que se efectuó una prueba exitosa de extracción. La interfaz documentada sí constituye evidencia suficiente de que el servicio soporta `Query`.

Existe además un servicio oficial más antiguo denominado `PuntosPeajes` cuya descripción refiere tarifas actualizadas hasta febrero de 2017; por esa fecha no es apto como fuente de precios actuales, aunque puede servir como control histórico/geográfico.

Datos.gob.cl no resolvió el problema tarifario. A 26-11-2026 la organización DGC tiene tres datasets publicados, todos XLSX y con licencia CC0, pero corresponden a contratos, inversión y asesorías/estudios; ninguno es un dataset de tarifas TAG 2026.  El portal de Dirección de Vialidad presenta conjuntos etiquetados “peajes”, pero la evidencia recuperada no permite atribuirles cobertura tarifaria de concesiones urbanas/interurbanas vigente en 2026.

La situación de Google Routes es la siguiente:

| Elemento | Evidencia al 26-11-2026 | Evaluación |
|---|---|---|
| `tollInfo.estimatedPrice` | Documentado oficialmente.  | **HECHO VERIFICADO** |
| Peaje existente sin precio | Google puede indicar peaje pero omitir `estimatedPrice`.  | **HECHO VERIFICADO** |
| Cobertura Chile para cálculo monetario | No quedó acreditada por documentación específica recuperada.  | **DATO FALTANTE** |
| TAG chileno como `TollPass` | No aparece en el enum vigente consultado.  | **HECHO VERIFICADO sobre el enum**, no prueba de ausencia total de cobertura |
| Vehículos comerciales | `estimatedPrice` se documenta para vehículos no comerciales.  | **RIESGO ALTO** |
| Precio | Cálculo de peajes activa Compute Routes Enterprise.  | **HECHO VERIFICADO** |
| Prueba real Chile | No realizada por bloqueo #9 y restricciones de la investigación. | **DATO FALTANTE** |

La lista general de cobertura de Routes se actualizó el 9 de noviembre de 2026 y separa expresamente cobertura de dos ruedas de cobertura de cálculo de peajes. Que Chile tenga soporte general de rutas o incluso de vehículos de dos ruedas no demuestra soporte monetario de tolls.

**PROPUESTA para una prueba futura, sólo si #9 autoriza facturación:** cinco rutas con ground truth conocido: Autopista Central, Costanera Norte, Santiago–Valparaíso por Ruta 68, Santiago–San Antonio por Ruta 78 y Santiago–Talca por Ruta 5. Para cada una deberían probarse al menos dos horarios, categoría liviana y un vehículo comercial liviano, verificando por separado: detección de peaje, monto, moneda, sentido y diferencia con tarifas oficiales. Una respuesta con “hay peaje” pero sin `estimatedPrice` debe contarse como **sin precio**, no como cálculo exitoso.

Entre servicios comerciales, TollGuru documenta explícitamente a Chile dentro de su cobertura y usa API key; además ofrece un modo postviaje que recibe tracks GPS CSV y calcula los peajes de la ruta probable.  Sin embargo, no cumple el objetivo permanente de $0: su pricing publicado contempla prueba temporal y planes pagos; el plan Starter parte en USD 80/mes para 5.000 transacciones, según la página consultada.

Maplink también declara cobertura de Toll API para Chile. Su API usa token Bearer, puede calcular peajes sobre rutas y publica un límite de 4.000 solicitudes por minuto para `/toll/v1/calculations`.  **DATO FALTANTE:** no se identificó un precio público verificable suficiente para modelar su costo mensual; no se contactó al proveedor.

OpenStreetMap constituye una alternativa gratuita para geometría/routing, pero su base está bajo ODbL: exige atribución y, al distribuir una base adaptada/construida sobre OSM, pueden activarse obligaciones de compartir bajo la misma licencia.  **PROPUESTA:** usar coordenadas oficiales MOP como fuente principal de pórticos y reservar OSM, si llega a utilizarse, para routing con separación clara de bases y cumplimiento de atribución. Así se reduce la dependencia legal de ODbL para el catálogo tarifario oficial.

## Movimientos TAG, cartolas, conciliación, privacidad y reutilización

No se encontró una API pública oficial/autorizada para descargar movimientos TAG personales consolidados de todas las concesionarias.

Sí existe evidencia de interfaces legítimas para usuarios autenticados. Autopase permite revisar consumos separados por Autopista Central, estacionamientos, autopistas interurbanas y otros servicios, y permite enviar o descargar el detalle.  Costanera Norte informa que en su Oficina Virtual los tránsitos no facturados pueden aparecer “a minutos” del paso e incluyen horario y tarifa.  Vespucio Norte permite descargar boletas y revisar detalle de tránsitos.

**DATO FALTANTE.** La documentación pública recuperada no especifica de forma consistente que esos detalles estén disponibles en CSV o Excel; PDF/boleta y descarga de detalle sí están documentados, pero no debe inventarse el formato. Tampoco se encontró un esquema interoperable oficial con campos normalizados `fecha-hora, pórtico, sentido, categoría, importe`.

El portal PasasteSinTag permite consultar tránsitos sin TAG y establece actualmente una ventana de disponibilidad desde el día 11 hasta el día 30 contado desde el tránsito. Es útil como referencia para operaciones sin TAG, no como cartola universal de un contrato TAG habilitado.

La Ley 21.547 creó la obligación de un sitio electrónico unificado para pagar cuentas de tarifas o peajes de distintas concesionarias y exige considerar autenticación, seguridad y privacidad.  Sin embargo, un pronunciamiento de Contraloría del 31 de julio de 2026 señaló que el plazo reglamentario para iniciar su operación estaba sobrepasado y que la DGC seguía realizando gestiones para implementarlo. Debido a que el resultado recuperado del dictamen proviene de una reproducción secundaria, esta situación debe tratarse con prudencia hasta disponer del enlace primario de Contraloría.

**PROPUESTA.** La importación más segura y viable para fase inicial es que el propio usuario cargue voluntariamente su cartola/archivo descargado. No se debe pedir usuario y contraseña de una concesionaria ni automatizar navegación de oficinas virtuales mediante scraping. El sistema debe transformar el documento sólo después de consentimiento explícito y guardar únicamente los datos necesarios para conciliar viajes.

A la fecha de consulta, la Ley 21.855 ya modificó la futura entrada en vigencia de la reforma de protección de datos de la Ley 21.719 al **15 de octubre de 2027**. Por tanto, el 26-11-2026 no debe describirse erróneamente esa reforma como vigente desde diciembre de 2026.  Aun así, una arquitectura nueva debería diseñarse desde ahora con minimización, finalidad específica, consentimiento y controles de eliminación/retención para evitar una migración costosa cuando el régimen entre en vigor.

En reutilización hay que separar cuatro escenarios. Los datasets de Datos.gob.cl identificados bajo la organización DGC están expresamente marcados CC0, pero no incluyen las tarifas necesarias.  La capa ArcGIS de pórticos muestra copyright “DGC, MOP”, pero en la página de servicio revisada no aparece una licencia abierta específica; por ello, **acceso público no equivale a permiso comprobado para redistribuir una copia íntegra**.  Los PDFs tarifarios son documentos oficiales públicos, pero tampoco se identificó una licencia de redistribución específica asociada a cada PDF; usar los hechos tarifarios con enlace y trazabilidad es menos riesgoso que republicar los documentos completos. OSM sí ofrece licencia explícita ODbL.

Google agrega otra restricción: sus términos específicos permiten usar contenido de Routes API sin mostrar un mapa Google, pero prohíben combinar ese contenido con un mapa no Google. Los términos consultados no otorgan una autorización explícita para convertir respuestas de peajes en un dataset histórico propio redistribuible.  **DATO FALTANTE:** antes de conservar indefinidamente resultados `tollInfo` como fuente tarifaria se requeriría una revisión contractual específica; no es recomendable asumir que una respuesta de API puede archivarse y redistribuirse libremente.

Para conciliación, deben distinguirse explícitamente cuatro conceptos: **movimiento de tránsito**, **documento facturado**, **deuda** y **pago**. Que una factura esté pagada no demuestra qué viaje originó un pórtico; y que exista un movimiento aún no facturado tampoco implica deuda vencida.

## Ejemplos tarifarios reproducibles y metodología de precisión

Los siguientes ejemplos son cálculos documentales basados en fuentes públicas; **no son pruebas de Google, ni lecturas de una cuenta TAG real**.

| Caso | Fuente y vigencia | Cálculo |
|---|---|---|
| Autopista Central PA3, sur→norte, auto/camioneta, fuera de punta | Tabla DGC 2026 | CLP 585,09.  |
| Mismo PA3, misma categoría, punta | Tabla DGC 2026 | CLP 1.170,18, exactamente 2× TBFP documental.  |
| Mismo PA3, misma categoría, saturación | Tabla DGC 2026 | CLP 1.755,28, aproximadamente 3× TBFP.  |
| Mismo PA3, camión categoría 2, saturación | Tabla DGC 2026 | CLP 3.510,56.  |
| Santiago–Los Vilos, Enlace Lo Pinto, auto/camioneta con o sin remolque, TBFP | Vigencia 01-01-2026 a 31-12-2026 | CLP 486.  |
| Mismo punto y categoría, TBP | Misma vigencia | CLP 972.  |
| Santiago–Los Vilos, Las Vegas, auto/camioneta con o sin remolque | Tabla 2026 | CLP 2.900.  |
| Acceso Vial AMB, auto/camioneta con o sin remolque | DGC 2026 | Pórtico CLP 889; modalidad manual CLP 1.800.  |
| Acceso Vial AMB, camión/bus | DGC 2026 | Pórtico CLP 1.778; manual CLP 2.650.  |

El caso PA3 es suficiente para mostrar que asignar siempre una “tarifa promedio” puede producir errores mucho mayores al 10% en el propio componente TAG. Pasar de CLP 585,09 a CLP 1.755,28 por horario supone una diferencia cercana al 200% respecto de la tarifa fuera de punta.

La misma concesión demuestra que el **sentido** no puede descartarse: PA13 Alameda–Río Mapocho, sur-norte, y PA14 Río Mapocho–Alameda, norte-sur, tienen importes base equivalentes para un mismo largo, pero ventanas punta/saturación diferentes. Un cálculo que conoce el pórtico pero no el sentido puede seleccionar la banda horaria equivocada.

La metodología de validación propuesta debe comparar una cotización congelada antes del viaje contra el movimiento posteriormente comprobado. Para cada viaje debe conservarse `estimado_TAG`, `TAG_comprobado`, lista de eventos estimados, lista de eventos reales, versión tarifaria y método de estimación. El emparejamiento debe usar vehículo, concesión/pórtico, hora y una ventana temporal configurable; nunca debe incorporar automáticamente todos los cobros del mismo día porque pueden corresponder a otros servicios.

**PROPUESTA de métricas:** error absoluto TAG = `|estimado - real|`; error relativo TAG = `|estimado-real| / real` sólo cuando `real > 0`; para viajes con TAG real = 0 deben medirse por separado falsos positivos en CLP y exactitud de “cero”. Además deben medirse tasa de pórticos omitidos, tasa de duplicados, tasa de categoría errónea, porcentaje de viajes con algún dato desconocido, mediana del error absoluto y percentil 90.

La meta del proyecto de ≤10% debe aplicarse al **costo total del servicio**, no automáticamente al TAG. **ESTIMACIÓN matemática:** si TAG representa 20% del costo real total y todos los demás componentes fueran exactos, un error de 30% en TAG aportaría aproximadamente 6% de error total. Por eso deben reportarse ambos indicadores de forma independiente.

**PROPUESTA de muestra inicial:** validar estratificadamente viajes urbanos e interurbanos, ambos sentidos, días laborales/sábados/domingos-festivos, fuera de punta/punta/saturación, rutas sin peajes, rutas de un pórtico y de múltiples pórticos, y los vehículos que el producto denomina auto, camioneta, furgón y camión liviano después de mapearlos a la categoría contractual correspondiente. Un viaje con cartola aún incompleta debe quedar `pendiente`, nunca contabilizarse como error cero.

## Alternativas y arquitectura recomendada

Las tres alternativas solicitadas por el proyecto y las cuatro alternativas originales del Issue #21 no son clasificaciones incompatibles. La correspondencia correcta es:

| Alternativa del usuario | Correspondencia Issue #21 | Evaluación |
|---|---|---|
| A. Ingreso manual asistido por tarifas oficiales | D. Manual asistido; puede consumir parte del dataset B | **Recomendada para v1** |
| B. Selección manual de pórticos + cálculo automático | B. Dataset propio | **Recomendada como siguiente evolución** |
| C. Detección automática por recorrido | A. Google `tollInfo`, B. dataset propio + motor geográfico, o C. API comercial | **Futura / experimental** |

**A. Ingreso manual asistido.** Es la opción de menor riesgo. El usuario conserva control sobre el monto y el sistema puede mostrar enlaces, tarifas oficiales, categoría y advertencias. No necesita resolver geométricamente una ruta. Puede funcionar con datos parciales: si no se conoce la tarifa, mantiene `desconocido`. Costo directo de fuente: potencialmente $0. Precisión depende del usuario, pero el riesgo de falsa certeza es bajo.

**B. Selección manual de pórticos.** Es la mejor relación entre costo, trazabilidad y precisión. Los pórticos pueden provenir de la capa oficial MOP y los importes de una tabla propia versionada a partir de DGC.  El usuario confirma qué puntos cruzará; el sistema resuelve banda horaria, categoría y suma. El mantenimiento tarifario pasa al proyecto, pero la decisión geográfica sigue en manos del transportista.

**C. Detección automática.** Presenta tres caminos. Google tiene la ergonomía más alta pero cobertura de precio en Chile no verificada, limitación explícita a precios de vehículos no comerciales y costo Enterprise.  Una solución propia con routing + intersección de pórticos podría ser gratuita en servicios externos, pero exige más ingeniería y QA. TollGuru/Maplink tienen cobertura chilena documentada, pero introducen dependencia comercial y TollGuru no es costo cero.

La arquitectura recomendada, sin implementación, separa el sistema en datos maestras y eventos. Una entidad `toll_point` conserva identificador oficial, concesión, tipo, sentido y coordenadas. `tariff_version` conserva vigencia, documento fuente, fecha de consulta y hash/referencia del documento. `tariff_rule` contiene pórtico, categoría contractual, banda horaria, día aplicable y importe. `vehicle_profile` conserva atributos físicos y una tabla separada resuelve la categoría por concesión. `trip_quote` congela la versión empleada y jamás se recalcula retroactivamente. `actual_movement` contiene únicamente movimientos cargados con consentimiento para conciliación.

Cada monto necesita un estado semántico independiente: `known`, `declared_zero` o `unknown`. **PROPUESTA:** nunca almacenar `unknown` como `0`; tampoco sumar silenciosamente un viaje parcial como si fuese completo. La UI debería mostrar “Costo TAG conocido: $X + N cargos aún desconocidos”.

Las tarifas deben interpretarse usando hora local chilena correspondiente al tránsito, no UTC puro. Debe conservarse el timestamp original y la zona horaria usada para resolver la regla, porque una clasificación errónea de 30 minutos puede cambiar TBFP a TBP o TS en Autopista Central.

La detección automática propia, si se aborda posteriormente, debe tomar una geometría de ruta y aplicar reglas geográficas que exijan **cruce del corredor + dirección compatible**, no mera proximidad a un pórtico. Un buffer geográfico demasiado amplio puede contabilizar pórticos paralelos o del sentido contrario.

## Costos, mantenimiento, riesgos y criterios de aceptación

Para las alternativas basadas en PDFs y geodatos MOP no se observó un precio de acceso en las fuentes oficiales consultadas. Por ello, **ESTIMACIÓN:** el costo incremental de datos puede ser $0 CLP si se mantienen dentro de la infraestructura existente; esto no significa costo total cero, porque hay trabajo humano de actualización y el consumo Cloudflare/Supabase depende de los planes concretos del proyecto, que no fueron auditados en esta investigación.

**ESTIMACIÓN de mantenimiento anual:** A manual asistida, 8–20 h/año para revisar enlaces y cambios; B dataset propio, aproximadamente 40–80 h/año para revisión de unas decenas de concesiones, carga, doble control y cambios extraordinarios; C automática propia, 80–160 h/año considerando además routing, geometría y regresiones. Son supuestos de planificación, no cifras oficiales.

Para Google, el costo ya puede modelarse documentalmente. El cálculo de peajes activa el SKU Compute Routes Enterprise; el precio global vigente incluye 1.000 eventos mensuales gratuitos y USD 15 por 1.000 hasta 100.000.

**ESTIMACIÓN de sensibilidad**, suponiendo 5 viajes/usuario/mes y 2 solicitudes de Routes por viaje:

| Usuarios mensuales | Solicitudes/mes | Costo Google estimado* |
|---:|---:|---:|
| 100 | 1.000 | USD 0 |
| 1.000 | 10.000 | USD 135 |
| 10.000 | 100.000 | USD 1.485 |

\*Sólo consumo del SKU según los supuestos anteriores, sin impuestos ni otros servicios; no implica que Google entregue tarifas correctas para Chile. El cálculo usa la franja oficial publicada de USD 15/1.000 después de las primeras 1.000.

Los mayores riesgos identificados son categoría mal mapeada; tarifa caducada; pórtico omitido; pórtico duplicado; sentido equivocado; resolver hora en banda incorrecta; asumir que “sin dato” significa cero; mezclar viajes distintos de una cartola; considerar factura/pago como equivalente a tránsito; y depender de una fuente externa cuya licencia o cobertura no permita conservar el resultado.

Los criterios de aceptación recomendados para cerrar esta investigación y permitir una fase productiva son los siguientes: **PROPUESTA** — toda tarifa automática debe tener concesión, pórtico, categoría, vigencia y fuente; ningún desconocido puede convertirse a cero; una cotización histórica debe permanecer inmutable después de cambios tarifarios; la categoría del vehículo debe validarse por concesión; el motor debe soportar sentido y hora local; las importaciones deben deduplicarse sin eliminar legítimos pasos repetidos; la conciliación debe separar movimientos de otros viajes; y cualquier alternativa C debe aprobar una batería de rutas con ground truth antes de activar cálculo automático para usuarios.

Para una futura prueba Google, aceptación mínima sugerida: las cinco rutas definidas anteriormente deben ejecutarse sólo después de habilitación explícita del Issue #9; debe registrarse por separado detección de peaje y obtención de importe; un resultado sin `estimatedPrice` es fallo de precio; y el importe debe compararse con la categoría contractual real. Dado que Google declara `estimatedPrice` para no comerciales, **no debería aprobarse para flete liviano sólo porque funcione para un automóvil particular**.

Respecto de la meta económica global, **PROPUESTA:** no aprobar el 10% hasta contar con una muestra real. El criterio final debería ser, como mínimo, error relativo del costo total ≤10% para una proporción previamente acordada de viajes, junto con un umbral independiente de omisiones TAG y cero falsos `0` derivados de datos ausentes. El percentil 90 es más útil que sólo el promedio porque impide ocultar rutas con errores grandes detrás de muchos viajes sencillos.

## Bibliografía verificable, contradicciones y datos faltantes

**MOP / DGC — Peajes y Pórticos.** Consulta 26-11-2026. Fuente primaria de documentos tarifarios 2026: `https://concesiones.mop.gob.cl/peajes-y-porticos/`.

**DGC — Autopista Central, tarifas 2026.** Vigencia documental 2026; consulta 26-11-2026: `https://concesiones.mop.gob.cl/uploads/sites/4/2026/03/AUTOPISTA-CENTRAL.pdf`. Define TBFP/TBP/TS, categorías, sentidos, pórticos y horarios.

**DGC — Concesión Santiago–Los Vilos, informe septiembre 2026.** Tarifas declaradas vigentes 01-01-2026 a 31-12-2026: `https://concesiones.mop.gob.cl/uploads/sites/4/2026/11/Informe-Ejecutivo_Ruta-5-Santiago-LV-sept2026.pdf`.

**DGC — Santiago–San Antonio, Ruta 78, informe julio 2026.** Documenta categorías, peajes Normal/Punta, inicio de free-flow y reajuste 2026 de 4,44%: `https://concesiones.mop.gob.cl/uploads/sites/4/2026/09/Informe-Ejecutivo_Santiago-%E2%80%93-San-Antonio-Ruta-78-julio2026.pdf`.

**DGC — Acceso Vial AMB, tarifas 2026.** Consulta 26-11-2026: `https://concesiones.mop.gob.cl/uploads/sites/4/2026/01/ACCESO-VIAL.pdf`.

**MOP ArcGIS REST — Puntos de Cobro.** Consulta 26-11-2026: `https://rest-sit.mop.gob.cl/arcgis/rest/services/CCOP/ELEMENTOS/MapServer/9`. Fuente geográfica oficial; licencia de redistribución específica no identificada.

**DGC — Preguntas y Respuestas.** Consulta 26-11-2026: `https://concesiones.mop.gob.cl/preguntas-y-respuestas/`. Normativa y funcionamiento general del sistema.

**MOP — anuncio Autopista Central del 12-10-2026.** `https://www.mop.gob.cl/presidente-jose-antonio-kast-presenta-rebaja-de-hasta-25-en-las-tarifas-del-tag-de-autopista-central/`. Demuestra existencia de cambios tarifarios extraordinarios sujetos a proceso administrativo.

**Datos.gob.cl — DGC.** Consulta 26-11-2026: `https://datos.gob.cl/organization/direccion-general-de-concesiones`. Los tres datasets visibles están marcados CC0, pero ninguno corresponde al catálogo de tarifas TAG requerido.

**Google Routes API — cálculo de peajes.** Consulta 26-11-2026: `https://developers.google.com/maps/documentation/routes/calculate_toll_fees`. Documenta `TOLLS`, `tollInfo`, precios desconocidos y limitación a vehículos no comerciales.

**Google Routes — RouteModifiers/TollPass.** Actualizado 18-11-2026: `https://developers.google.com/maps/documentation/routes/reference/rest/v2/RouteModifiers`. No aparece un TollPass chileno en el enum recuperado.

**Google — SKU Routes.** Actualizado 30-10-2026: `https://developers.google.com/maps/billing-and-pricing/sku-details/routes`. “Cálculo de peajes” activa Compute Routes Enterprise.

**Google Maps Platform — precios globales.** Consulta 26-11-2026: `https://developers.google.com/maps/billing-and-pricing/pricing`. Compute Routes Enterprise: 1.000 eventos gratuitos/mes y USD 15/1.000 en el primer tramo pago.

**Google Maps Platform — términos específicos vigentes desde 28-10-2026.** `https://cloud.google.com/archive/maps-platform/terms/maps-service-terms-20261028`. Contiene restricciones de uso de Routes con mapas no Google.

**TollGuru — documentación Toll API.** Consulta 26-11-2026: `https://tollguru.com/toll-api-docs`; declara Chile entre los países cubiertos y autenticación por API key.

**TollGuru — pricing.** Consulta 26-11-2026: `https://tollguru.com/toll-api-pricing-plans`. Servicio comercial; no satisface costo permanente cero.

**Maplink — cobertura Toll API.** Consulta 26-11-2026: `https://developers.maplink.global/en/service-coverage-and-particularities/`; Chile aparece explícitamente entre los países cubiertos.

**OpenStreetMap — copyright/licencia.** Consulta 26-11-2026: `https://www.openstreetmap.org/copyright`; ODbL y obligaciones de atribución/share-alike de base adaptada.

**Ley 21.547.** Texto oficial BCN: `https://www.bcn.cl/leychile/navegar?idNorma=1190824&tipoVersion=0`. Establece sitio electrónico unificado de tarifas/peajes.

**Ley 21.855 / modificación de Ley 21.719.** Versión oficial BCN de 23-11-2026: la entrada en vigencia del nuevo régimen de protección de datos queda fijada al 15-10-2027.

Quedan como **DATO FALTANTE**: cobertura monetaria real de Google `tollInfo` en Chile; cinco pruebas Google bloqueadas por #9; API oficial de importes tarifarios; licencia expresa de redistribución para la capa ArcGIS MOP y los PDFs tarifarios; formato CSV/Excel uniforme de cartolas TAG; API autorizada para movimientos personales; fuente primaria recuperada de Contraloría para el estado actual del portal unificado; precios públicos de Maplink; reglas exactas de redondeo factura por concesión cuando la tabla MOP expresa decimales; y medición empírica del objetivo ≤10% sobre viajes reales.

La evidencia revisada respalda **mantener v1 manual**, avanzar hacia **selección manual de pórticos + dataset oficial versionado** como siguiente etapa y dejar la detección automática para una fase posterior condicionada a validación. Esa ruta preserva el bloqueo #9, el costo directo cercano a $0 y la trazabilidad exigida por el Issue #21.
