> **Archivo documental de Deep Research — 26-11-2026.** Refs: #22, #46, #54, #57. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

> **Advertencia de actualización:** la fecha de entrada en vigor de Ley 21.719 citada en este informe difiere de la indicada por el informe TAG y el informe rendimiento/desgaste, que remiten a Ley 21.855. No implementar ninguna fecha sin verificar el texto legal vigente. Las imágenes originales no se incluyen ni se autoriza su reutilización.

# Configuración asistida de vehículos y experiencia digital del transportista chileno



**Fecha de referencia:** 26 de noviembre de 2026.
**Alcance:** Chile, con foco en conductores y transportistas que usan camionetas, furgones y vehículos livianos. Los informes anteriores del proyecto no están disponibles en esta conversación; por ello, el análisis se restringe a identificación vehicular, asistencia al conductor y UX/UI, evitando repetir análisis de desgaste, competencia o costos salvo cuando es necesario para resolver una brecha concreta.

Las etiquetas usadas son **HECHO VERIFICADO**, **ESTIMACIÓN**, **PROPUESTA** y **DATO FALTANTE**.

## Resumen ejecutivo

**HECHO VERIFICADO.** La mejor fuente pública chilena para autocompletar características energéticas es **Consumo Vehicular**, del Ministerio de Energía, alimentada con datos del proceso de homologación del Centro de Control y Certificación Vehicular, 3CV. La plataforma permite trabajar con marca, modelo, propulsión y Código de Informe Técnico, y expone cilindrada, transmisión, carrocería, fecha de certificación y rendimientos homologados. Además, existe al menos una descarga oficial en formato Excel —por ejemplo, `RENDIMIENTOOFICIAL08may2026.xlsx`—, lo que hace técnicamente viable mantener una base local sin pagar una API por consulta.

**HECHO VERIFICADO.** Esa base no resuelve por sí sola la identificación exacta del vehículo del usuario: el sistema trabaja con vehículos homologados y con fecha de certificación, no necesariamente con el mismo concepto de “año modelo” que usa comercialmente un fabricante o el “año de fabricación” inscrito en el padrón. El padrón chileno sí contiene tipo, marca, modelo, año de fabricación, combustible, peso bruto, motor, chasis y VIN; su obtención requiere ClaveÚnica y actualmente cuesta $1.560.

**PROPUESTA.** La configuración ideal no debería pedir al conductor cilindrada, rendimiento homologado ni capacidad del estanque al inicio. Debe empezar con tres preguntas: **marca → modelo → año**, mostrar las coincidencias disponibles y solicitar confirmación visual de versión/combustible solamente cuando exista ambigüedad. Posteriormente se debería ofrecer “No sé” en todos los datos técnicos que no sean imprescindibles.

**HECHO VERIFICADO.** Para medir consumo real no es necesario conocer la capacidad del estanque. El propio Ministerio de Energía enseña un método basado en llenar el estanque, registrar TRIP u odómetro y volver a llenar; Fuelio usa el mismo principio y necesita al menos dos llenados completos para calcular consumo.

**PROPUESTA.** La calculadora debería separar explícitamente dos conceptos: **“rendimiento de referencia”** y **“rendimiento medido de tu vehículo”**. Los valores 3CV provienen de homologación y son comparables entre modelos, pero el Ministerio advierte que el rendimiento efectivo depende de conducción, mantención y condiciones ambientales/geográficas.

**HECHO VERIFICADO.** Diseñar para baja carga cognitiva está especialmente justificado en Chile. En PIAAC 2023, 53% de los adultos chilenos quedó en nivel 1 o inferior de comprensión lectora, 56% en nivel 1 o inferior en razonamiento matemático y 56% en resolución adaptativa de problemas; esto no describe específicamente a transportistas, pero sí demuestra que una interfaz que exige conversiones, proporciones o procedimientos de varios pasos excluiría a una fracción importante de usuarios.

## Identificación del vehículo y fuentes chilenas

### Fuentes disponibles y utilidad real

| Fuente | Qué puede entregar | Granularidad / cobertura | Acceso y reutilización | Evaluación |
|---|---|---|---|---|
| **Consumo Vehicular / Ministerio de Energía–3CV** | Marca, modelo, propulsión, transmisión, carrocería, cilindrada, fecha de certificación, Código Informe Técnico, rendimientos ciudad/carretera/mixto y CO₂.  | Vehículos livianos y medianos homologados. La nueva plataforma informa homologaciones WLTC desde octubre de 2025; la plataforma histórica conserva datos NEDC.  | Existe descarga Excel oficial. No encontré documentación pública de una API estable ni términos específicos que autoricen republicación masiva del dataset fuera del portal.  | **HECHO VERIFICADO:** mejor candidata para autocompletar motor/rendimiento. **DATO FALTANTE:** licencia específica de reutilización del archivo 3CV. |
| **Registro Civil / padrón** | Tipo, marca, modelo, año fabricación, combustible, peso bruto, motor, chasis, VIN y datos del propietario.  | Vehículo individual, ligado a PPU y propietario. | Requiere ClaveÚnica y pago; no se verificó API pública gratuita para terceros.  | **HECHO VERIFICADO:** excelente para confirmación humana; mala base para autocompletado automático gratuito. |
| **Revisión Técnica / PRT** | Documentación inspeccionada incluye patente, tipo, marca/modelo, año fabricación, motor y VIN; formularios de inspección contemplan cilindrada y combustible.  | Vehículo individual; además existen archivos descargables de revisiones por mes/año.  | Hay datos descargables, pero no se verificó que puedan usarse como un lookup público PPU→ficha técnica para una aplicación comercial. | **PROPUESTA:** estudiar estructura de las descargas antes de considerarlas fuente de autocompletado. |
| **Datos.gob.cl** | Algunos municipios publican bases de permisos de circulación en CSV/XLSX.  | Cobertura fragmentada por organismo/comuna; no constituye un catálogo nacional uniforme. | Existen datasets con licencia Creative Commons Attribution.  | **HECHO VERIFICADO:** útil como fuente complementaria, no como maestro vehicular nacional. |
| **Fabricantes/importadores** | Fichas técnicas, manuales, equipamiento, motores y en algunos casos capacidades. Chery Chile mantiene una biblioteca de manuales actuales.  | Granularidad por versión, pero la cobertura histórica varía. | Generalmente páginas y PDFs protegidos por derechos de autor; no existe licencia general para copiar imágenes o redistribuir fichas. | **PROPUESTA:** usar como fuente de verificación, no como base gráfica reusable sin permiso. |

**HECHO VERIFICADO.** La homologación no debe confundirse con consumo real. El Ministerio define sus resultados como referenciales y obtenidos en condiciones de laboratorio; su función principal es permitir comparación estandarizada.

**HECHO VERIFICADO.** También existe una discontinuidad metodológica relevante. Desde el 1 de octubre de 2025 las nuevas homologaciones de vehículos livianos y medianos usan WLTC; el portal indica expresamente que las etiquetas anteriores bajo NEDC deben consultarse en la plataforma histórica. Comparar directamente dos cifras sin guardar el ciclo de ensayo puede producir una falsa precisión.

### Arquitectura recomendada de autocompletado

**PROPUESTA.** Para la primera versión conviene evitar cualquier dependencia de patentes. Se puede descargar periódicamente la planilla 3CV, normalizarla localmente y usarla como buscador:

`Marca → Modelo → combustible/propulsión → transmisión → cilindrada → coincidencia 3CV`

El sistema mostraría después:

> “Encontramos esta versión: Chery · 1.6 gasolina · manual. ¿Es la tuya?”

Si hay varias coincidencias:

> “Hay más de una versión parecida. Mira tu padrón o ficha técnica y elige la que corresponda.”

Si no aparece:

> “No encontramos tu versión. Puedes seguir igual y completar solo lo que sepas.”

Esto elimina la necesidad de que el conductor conozca expresiones como “1598 cc”, “WLTC”, “Código CIT” o “propulsión”.

### Qué autocompletar y qué confirmar

| Dato | Autocompletar | Confirmación recomendada |
|---|---:|---|
| Marca | Sí | Usuario |
| Modelo | Sí | Usuario |
| Año de fabricación | No confiar solo en 3CV | Padrón/usuario |
| Año modelo comercial | **DATO FALTANTE** en una fuente nacional homogénea | Usuario/fabricante |
| Combustible | Sí, si la coincidencia es inequívoca | Usuario |
| Cilindrada | Sí | Usuario si existen variantes |
| Transmisión | Sí | Usuario |
| Rendimiento homologado | Sí | No tratarlo como rendimiento real |
| Ciclo NEDC/WLTC | Sí | Interno, sin exigir conocimiento al usuario |
| Capacidad de estanque | No de forma universal | Manual/fabricante |
| Kilometraje actual | No | Usuario |
| Rendimiento real | No | Medición propia |
| Precio por litro | Puede sugerirse desde una fuente de precios futura | Usuario confirma |
| Litros cargados | No | Boleta o usuario |

**DATO FALTANTE.** No se identificó una API estatal gratuita, documentada y públicamente habilitada que, ingresando una patente chilena, entregue automáticamente al proyecto marca, modelo, motor, cilindrada y versión comercial sin autenticación o pago. La existencia de páginas de consulta pública no equivale a una autorización para automatizar o raspar sus resultados.

## Asistencia al conductor y caso Chery

### Enseñar TRIP y odómetro sin lenguaje técnico

**HECHO VERIFICADO.** El Ministerio de Energía propone usar el cuenta kilómetros de viaje “TRIP”; si el vehículo no dispone de él, permite usar el odómetro total y registrar la lectura al momento de llenar el estanque.

**PROPUESTA.** El tutorial no debería empezar definiendo “odómetro”. Debería mostrar una foto/ilustración y preguntar:

> **¿Cuál número cambia mientras manejas?**
> “TRIP” parte cerca de 0 y sirve para medir un recorrido.
> El número grande que nunca vuelve a cero son los kilómetros totales del vehículo.

Pantalla siguiente:

> **Antes de salir**
> Pon TRIP en 0. Si no sabes hacerlo, no importa: anota los kilómetros totales.

Pantalla al cargar combustible:

> **Después de llenar**
> Escribe los litros que aparecen en la boleta. No necesitas saber cuántos litros caben en el estanque.

### Litros, precio y boleta

**PROPUESTA.** La interfaz debería pedir una fotografía opcional de la boleta, pero no depender de reconocimiento automático. Debajo mostrar tres ejemplos gráficos propios:

`Litros: 32,48 L`
`Precio por litro: $1.289`
`Total pagado: $41.868`

Si el usuario escribe litros y total, la aplicación puede calcular el precio unitario; si escribe litros y precio unitario, puede comprobar el total. Esto es una validación matemática, no una fuente externa.

### km/L y L/100 km

**PROPUESTA.** Para Chile, mostrar **km/L como unidad principal** porque es la usada por la etiqueta oficial de consumo energético. La conversión a L/100 km debería ser automática y secundaria.

Ejemplo de lenguaje:

> **Rinde 12 km/L**
> Significa que, en promedio, recorres unos 12 km con un litro.

La interfaz no necesita pedir al usuario que calcule L/100 km. Si requiere mostrarlo, puede hacerlo automáticamente con `100 ÷ km/L`.

### Medición real recomendada

**HECHO VERIFICADO.** Fuelio solicita odómetro y combustible en cada llenado y muestra consumo después del segundo llenado completo; este patrón evita estimar consumo desde un único llenado.

**PROPUESTA.** El producto debería decir:

> “Todavía no tenemos suficiente información.”
> “Registra otro llenado completo y podremos calcular tu rendimiento real.”

Esto es mejor que mostrar inmediatamente una cifra aparentemente precisa.

### Chery Tiggo 3 1.6 de 2016

Aquí es importante separar hechos de coincidencias comerciales.

**HECHO VERIFICADO.** Existe una ficha chilena fechada en julio de 2016, con marca Chery y modelo comercial impreso como **TIGGO**, versión **1.6 DVVT**, motor **ACTECO SQRE4G16**, gasolina, 1.598 cc y valores 3CV de **10,4 km/L ciudad, 15,6 carretera y 13,2 mixto**. La ficha también declara “Trip Computer con indicador de mantención y consumo instantáneo”.

**DATO FALTANTE.** Esa ficha no identifica en su portada la denominación exacta “Tiggo 3 1.6 año modelo 2016”. Por lo tanto, no es suficiente para afirmar que cada Chery Tiggo 3 inscrito como 2016 en Chile corresponde exactamente a esa configuración. Un catálogo de Chileautos sí muestra un “2016 Chery Tiggo 3 1.6 BC” con motor 1,6 L gasolina y 13,2 km/L, pero es una fuente comercial secundaria, no una certificación oficial.

**DATO FALTANTE.** No se encontró en las fuentes primarias chilenas revisadas una capacidad de estanque verificable para el **Tiggo 3 1.6 2016 exacto**. Una base extranjera informa 55 L, pero no debería incorporarse al producto como dato confirmado para Chile.

**PROPUESTA.** En este caso la interfaz debería mostrar:

> “Encontramos una ficha chilena Chery 1.6 muy similar a tu vehículo.”
> “Confirma antes de usar estos datos.”

y nunca:

> “Tu Tiggo 3 tiene estanque de 55 L.”

La fotografía mostrada al inicio de este informe es útil para entender visualmente la diferencia entre TRIP y odómetro, pero corresponde a una publicación comercial internacional y **no debería reutilizarse dentro de la aplicación sin autorización**. Para el producto conviene crear una ilustración propia de un tablero genérico o fotografiar un vehículo con autorización del propietario.

## UX/UI para conductores con baja carga digital

### Evidencia de aplicaciones existentes

Fuelio reduce el flujo inicial a tres pasos: agregar vehículo, registrar llenados y revisar resultados; permite elegir kilómetros/litros, no requiere cuenta para el uso básico y mantiene una versión gratuita plenamente utilizable.

Drivvo organiza combustible, gastos, servicios e ingresos y permite registrar datos desde Android, iOS o web; también expone costo por kilómetro y consumo como resultados derivados de los registros.

Simply Auto admite km/L y L/100 km, llenados parciales, voz, fotografías de comprobantes y registro automático de recorridos.

El patrón común verificable es que estas aplicaciones **no obligan a completar una ficha técnica automotriz completa antes de aportar valor**. Registran primero datos cotidianos —kilometraje, combustible, gasto— y calculan resultados después.

### Recomendaciones concretas por pantalla

| Pantalla | Contenido mínimo | Texto sugerido | Prevención de error |
|---|---|---|---|
| Inicio | “Calcular un flete” / “Configurar mi vehículo” | “Puedes empezar aunque no sepas todos los datos.” | No bloquear por configuración incompleta. |
| Vehículo | Marca, modelo, año | “¿Qué vehículo usas?” | Autocompletado y búsqueda tolerante a errores. |
| Coincidencia | Combustible, transmisión, cilindrada | “¿Es esta tu versión?” | Mostrar máximo 2–3 diferencias relevantes. |
| Datos desconocidos | Botón “No sé” | “Lo puedes completar después.” | No usar campos obligatorios salvo los indispensables. |
| Kilometraje | Un único número | “¿Cuántos km marca ahora?” | Rechazar caídas imposibles respecto al registro anterior. |
| Combustible | Litros + total o precio/L | “Copia estos datos de la boleta.” | Calcular el tercer valor y avisar si no coincide. |
| Medición | TRIP o kilómetros inicial/final | “¿Cuánto recorriste desde el último llenado?” | Aceptar ambas formas. |
| Resultado | km/L real + referencia homologada | “Tu vehículo está rindiendo…” | Etiquetas separadas: “medido” y “referencia 3CV”. |
| Cotización/costo | Utilizar datos ya guardados | No volver a preguntar por el vehículo | Reutilización de configuración confirmada. |

**PROPUESTA.** El avance debería ser progresivo: una pregunta principal por pantalla en configuración inicial, con detalles avanzados escondidos bajo “Ver más”. Esto reduce simultáneamente lectura, desplazamiento y decisiones.

**HECHO VERIFICADO.** Android recomienda que todo campo editable tenga una etiqueta descriptiva; también recomienda soportar aumento de tamaño de texto y evitar dimensiones rígidas que rompan la interfaz al ampliar fuentes.

**PROPUESTA.** En esta aplicación, un campo no debería depender solo de un placeholder. Usar siempre:

> **Litros cargados**
> Ejemplo: 34,6

en lugar de un campo vacío que diga únicamente “34,6”.

### Confianza y resistencia al cambio

**HECHO VERIFICADO.** El 96,6% de los hogares chilenos declaró acceso propio y pagado a internet en la encuesta SUBTEL 2025, pero alta conectividad no significa alta capacidad para operar herramientas complejas.

**HECHO VERIFICADO.** La evidencia PIAAC muestra dificultades relevantes de la población adulta chilena en tareas de varios pasos y resolución adaptativa de problemas. Esa evidencia es poblacional, no específica de camioneros ni transportistas independientes.

**PROPUESTA.** Para construir confianza, cada automatización debería ser explicable:

> “Usamos el rendimiento oficial 3CV como referencia.”
> “Después de dos cargas completas podremos reemplazarlo por tu rendimiento real.”

Evitar expresiones como “IA detectó” o “algoritmo estimó” cuando el dato proviene simplemente de una tabla oficial.

## Automatización gratuita, límites legales y técnicos

La automatización gratuita más defendible es una **base local de homologaciones 3CV actualizada periódicamente**, combinada con selección del usuario. El Ministerio ya publica archivos descargables, por lo que no es necesario consultar la web en cada sesión.

**PROPUESTA.** La jerarquía de confianza debería ser:

`Medición propia del usuario → dato confirmado en documento del vehículo → homologación 3CV exacta → fabricante/importador exacto → coincidencia probable → dato desconocido`

No rellenar silenciosamente una brecha con una especificación internacional.

**HECHO VERIFICADO.** El padrón contiene información personal además de datos del vehículo, incluyendo propietario, domicilio y RUN/RUT; por ello no debe tratarse como una simple base técnica.

**HECHO VERIFICADO.** A la fecha de referencia, 26 de noviembre de 2026, la nueva Ley 21.719 de protección de datos personales tiene vigencia fijada para el **1 de diciembre de 2026**, pocos días después de este informe. La ley refuerza obligaciones sobre tratamiento de datos personales y crea una autoridad especializada.

**PROPUESTA.** Por diseño, la aplicación debería evitar guardar PPU, VIN, fotos de padrón y boletas salvo que sea necesario. Si se permite fotografiar una boleta, almacenar únicamente los datos extraídos necesarios o permitir borrarla tras confirmar. Esta recomendación debe revisarse jurídicamente antes de producción; no sustituye asesoría legal.

**DATO FALTANTE.** No se verificó una licencia explícita para redistribuir comercialmente la planilla de homologaciones publicada en Consumo Vehicular. Antes de incorporar el dataset completo al producto público conviene confirmar las condiciones de reutilización con la institución o mediante sus términos oficiales. La ausencia de una restricción visible no equivale a una autorización.

**HECHO VERIFICADO.** En Datos.gob.cl sí existen datasets que declaran expresamente licencia Creative Commons Attribution, por lo que cada fuente debe tratarse según su licencia particular y no bajo una presunción general sobre “datos públicos”.

## Validación y criterios de usabilidad

**PROPUESTA.** La primera prueba debería hacerse con conductores reales, no solo con estudiantes o personas digitalmente competentes. Un test útil puede usar cinco tareas: identificar su vehículo; registrar kilometraje; registrar una carga desde una boleta; explicar con sus propias palabras qué significa km/L; y obtener el primer resultado sin ayuda.

Los criterios de aprobación recomendados son: al menos 90% completa la configuración básica sin intervención; menos de 60 segundos para registrar una carga después del primer uso; menos de 10% confunde TRIP con odómetro tras ver el tutorial; menos de 10% interpreta el rendimiento homologado como su rendimiento real; y ningún usuario debe quedar bloqueado por desconocer cilindrada, capacidad de estanque o versión exacta. Estos umbrales son **PROPUESTA**, no estándares de mercado ni resultados observados.

Medir también número de retrocesos, campos abandonados, uso de “No sé”, errores de decimal, diferencia entre valor de boleta y valor ingresado, solicitudes de ayuda y porcentaje que completa una segunda carga de combustible. El indicador más importante para la medición real no es “terminó el tutorial”, sino **“logró registrar dos llenados completos correctamente”**, porque recién entonces aplicaciones de referencia como Fuelio calculan el consumo real.

Para el lenguaje, conviene validar frases concretas con usuarios chilenos. Una primera versión a probar sería: “¿Cuántos km marca ahora?”, “¿Cuántos litros cargaste?”, “¿Cuánto pagaste por litro?”, “¿No sabes este dato? Déjalo para después”, “Este rendimiento es de referencia” y “Después de otra carga podremos medir el rendimiento de tu vehículo”. Son **PROPUESTAS**, no expresiones validadas en investigación de campo.

### Fuentes principales consultadas

**Ministerio de Energía — Consumo Vehicular.** Información oficial de homologación, etiqueta, metodología de rendimiento y archivos 3CV. Consulta: 26-11-2026.
https://www.consumovehicular.cl/
https://consumovehicular.minenergia.cl/
https://consumovehicular.minenergia.cl/node/11095
https://www.consumovehicular.cl/calcular-rendimiento

**Servicio de Registro Civil / ChileAtiende.** Contenido del padrón, requisitos y costo. Consulta: 26-11-2026.
https://www.chileatiende.gob.cl/fichas/3412-certificados-asociados-a-vehiculos-motorizados-y-hoja-de-vida-del-conductor

**Ministerio de Transportes — PRT.** Identificación vehicular y datos utilizados en revisiones técnicas. Consulta: 26-11-2026.
https://www.prt.cl/Descargas/index.html

**Chery / ficha chilena 2016.** Documento comercial histórico de referencia para el caso Tiggo. Consulta: 26-11-2026.
https://www.piamonte.cl/wp-content/uploads/2016/11/CHERY-TIGGO.pdf
https://chery.cl/manual-de-usuario-y-garantia/

**SUBTEL.** Encuesta Acceso y Uso de Internet 2025. Consulta: 26-11-2026.
https://www.subtel.gob.cl/estudios/internet-y-sociedad-de-la-informacion/

**OCDE — Survey of Adult Skills 2023, Chile.** Competencias lectoras, matemáticas y resolución de problemas. Consulta: 26-11-2026.
https://www.oecd.org/es/publications/2024/12/survey-of-adults-skills-2023-country-notes_df7b4a60/chile_043083fb.html

**Fuelio.** Flujo de registro de combustible y cálculo de consumo. Consulta: 26-11-2026.
https://fuel.io/

**Drivvo.** Registro de combustible, gastos y kilómetros. Consulta: 26-11-2026.
https://www.drivvo.com/en-US/personal-use/

**Simply Auto.** Registro de combustible, unidades y comprobantes. Consulta: 26-11-2026.
https://www.simplyauto.app/

**Biblioteca del Congreso Nacional.** Reglamento del Registro de Vehículos Motorizados y Ley 21.719. Consulta: 26-11-2026.
https://www.bcn.cl/leychile/navegar?idNorma=1158665
https://www.bcn.cl/leychile/navegar?i=1209272&f=2026-12-01
