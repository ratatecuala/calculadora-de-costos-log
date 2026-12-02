> **Archivo documental de Deep Research — 26-11-2026.** Refs: #20. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

# Investigación técnica: precios de combustible para una calculadora de costos de transporte en Chile

**Fecha de referencia:** 26 de noviembre de 2026, America/Santiago.
**Fecha efectiva de consulta de las fuentes:** 26 de noviembre de 2026, salvo cuando se indique expresamente otra fecha.
**Alcance:** investigación documental y pruebas públicas no autenticadas. No se crearon cuentas, no se usaron credenciales privadas, no se contrataron servicios, no se activaron APIs y no se modificó el repositorio.

## Resumen ejecutivo y conclusiones principales

**HECHO VERIFICADO.** Chile dispone de un sistema oficial, nacional y obligatorio de información de precios minoristas de combustibles en estaciones de servicio: **Bencina en Línea**, administrado por la Comisión Nacional de Energía. Los operadores deben informar cada precio de venta al público y cualquier variación de manera simultánea al cambio en la paleta de la estación. El precio definido por la regulación incluye impuestos, se expresa en pesos chilenos y no considera descuentos. La responsabilidad por la veracidad y exactitud recae en el operador de la estación; la CNE puede difundir la información, pero la propia resolución señala que no responde por su veracidad. Fuente: CNE/Resolución Exenta N.º 492 de 2023, consultada 26-11-2026.

**HECHO VERIFICADO.** La obligación comprende, entre otros combustibles, gasolina 93, 95 y 97 octanos y petróleo diésel; Bencina en Línea ofrece información georreferenciada por región y comuna de estaciones que operan en Chile y sus precios de venta. Fuente: CNE, consultada 26-11-2026.

**HECHO VERIFICADO.** Existe una **API oficial CNE en `api.cne.cl`**, que se presenta como de “acceso completo y gratuito” y requiere registro para conectar aplicaciones. La documentación oficial confirma autenticación `Authorization: Bearer <token>` para endpoints protegidos. El endpoint documentado más directamente relacionado con precios agregados es `GET /api/ea/precio/combustibleliquido`, que declara campos `fecha`, `anio`, `mes`, `region_nombre`, `region_cod`, `tipo_combustible` y `precio_por_litro`. El propio documento aparece rotulado **“Desarrollando”**. Fuente: CNE API y documentación oficial, consulta 26-11-2026.

**DATO FALTANTE.** No fue posible certificar en esta investigación la duración del token, método de renovación, límites de solicitudes, SLA, cuotas por usuario/IP, licencia específica de la API, ni autorización expresa para almacenar y redistribuir los datos dentro de una aplicación pública, gratuita o comercial. La documentación públicamente indexada revisada no contiene esos términos. La página de registro únicamente solicita nombre, correo, contraseña y confirmación. Fuente: CNE API, consulta 26-11-2026.

**DATO FALTANTE.** Tampoco se pudo ejecutar una consulta autenticada al endpoint de precios porque la autorización actual prohíbe crear una cuenta y utilizar credenciales. Una prueba HTTP pública mediante el entorno de investigación tampoco pudo establecer conexión DNS directa con `api.cne.cl`/`api.bencinaenlinea.cl`; esto **no demuestra una caída del servicio**, solo un bloqueo/limitación de este entorno. La documentación y páginas públicas sí estaban indexadas y accesibles mediante búsqueda. Por tanto, el criterio del issue #20 de “consulta de prueba exitosa o bloqueo documentado” queda cubierto solo por la segunda vía. El issue sigue abierto y solicita exactamente esta verificación. Fuente: GitHub, consulta 26-11-2026.

**HECHO VERIFICADO.** Existen datos históricos oficiales. Energía Abierta publica “Precios Históricos de Bencina en Línea” desde 2012 y la CNE mantiene una serie de precios regionales mensuales. Sin embargo, hay una inconsistencia interna en la frecuencia declarada: una página oficial señala actualización semanal los lunes, mientras una ficha del portal legado indica actualización semestral en enero y julio. Antes de automatizar una descarga histórica debe comprobarse el archivo real y su `last modified`. Fuentes oficiales CNE/Energía Abierta, consulta 26-11-2026.

**HECHO VERIFICADO.** ENAP no constituye una fuente apropiada del precio minorista efectivo para calcular un flete. ENAP vende mayoristamente y declara expresamente que no fija los precios finales; el margen de distribución lo determinan las distribuidoras. Sus precios de paridad/importación y reportes semanales son referencias mayoristas/regulatorias, no precios que paga directamente un transportista en un surtidor. Además, las tablas de paridad publican gasolina 93 y 97 y diésel, pero no un precio retail de gasolina 95. Fuente: ENAP y CNE, consulta 26-11-2026.

**PROPUESTA.** Para la calculadora, el orden económico recomendado es: **precio real pagado por el usuario → precio de estación elegida → mediana comunal de estaciones válidas → mediana o promedio regional → referencia nacional solo como último respaldo**. El precio automático debe presentarse siempre como “precio de referencia” y nunca reemplazar silenciosamente un precio real introducido por el transportista.

**PROPUESTA.** La integración no debería consultar CNE desde cada navegador. Debe existir un proceso servidor a servidor en Cloudflare, con credencial CNE almacenada como secreto, que actualice un pequeño caché central y publique al frontend únicamente datos derivados y metadatos de frescura. Con 4–6 actualizaciones diarias, el número de consultas hacia CNE podría ser de apenas 120–180 al mes, independientemente de tener 100 o 10.000 usuarios.

## Inventario de fuentes, disponibilidad y naturaleza económica

### Bencina en Línea y normativa CNE

**HECHO VERIFICADO.** La Resolución Exenta N.º 492 de 13 de octubre de 2023 modificó y refundió la Resolución N.º 60 de 2012. Establece que todas las estaciones que expendan combustible al público deben informar a la CNE sus precios cada vez que cambien y mantenerlos permanentemente actualizados. El ingreso debe realizarse simultáneamente al cambio de la paleta. El precio se define como precio final de venta al público, con impuestos y sin descuentos.

**HECHO VERIFICADO.** La regulación obliga a informar todos los combustibles vendidos por la estación, incluyendo como mínimo 93, 95 y 97 octanos; el sistema oficial también muestra diésel y otras categorías. La aplicación CNE afirma disponer de información georreferenciada por **regiones y comunas**, de todas las estaciones operativas y sus respectivos precios.

**HECHO VERIFICADO.** La resolución distingue claramente la procedencia y responsabilidad del dato: el operador es responsable individualmente de la exactitud; la Superintendencia puede inspeccionar, verificar y monitorear el cumplimiento; y la CNE declara que no es responsable de la exactitud de la información entregada por los operadores.

Esto implica que un precio oficial de Bencina en Línea es un **precio declarado oficialmente por la estación**, no una lectura independiente del surtidor realizada por la CNE.

| Nivel | Disponibilidad oficial | Tipo de dato | Vigencia/frecuencia |
|---|---|---|---|
| Estación | **HECHO VERIFICADO: sí** | Precio de venta declarado por la estación | Debe cambiar simultáneamente cuando cambia la paleta.  |
| Comuna | **HECHO VERIFICADO: la aplicación permite consulta territorial** | Derivable de las estaciones de la comuna | La regulación no define un “promedio comunal oficial” obligatorio.  |
| Región | **HECHO VERIFICADO: sí** | Series/estadísticas agregadas y datos API | La API de Energía Abierta documenta precio regional y mes.  |
| Nacional | **HECHO VERIFICADO: existen publicaciones denominadas nacionales** | Estadística agregada/reporte | No se encontró en la documentación API revisada un campo explícito `precio_nacional`.  |
| Histórico estación | **DATO FALTANTE para acceso API documentado** | El sistema ciudadano puede mostrar evolución reciente; no se documentó endpoint histórico granular | No verificado |
| Histórico regional | **HECHO VERIFICADO: sí** | Serie histórica | CNE/Energía Abierta.  |

### Energía Abierta

**HECHO VERIFICADO.** Energía Abierta, plataforma de la CNE, lista “Bencina en Línea”, “Precios Históricos de Bencina en Línea”, precios semanales en RM, precios nacionales de combustibles líquidos y otras series de hidrocarburos.

**HECHO VERIFICADO CON INCONSISTENCIA DOCUMENTAL.** La página actualmente indexada bajo `energiaabierta.cne.cl` dice que el histórico de Bencina en Línea se actualiza **semanalmente los lunes**, mientras la ficha `energiaabierta.cl/datasets-estadistica/...` indica **semestralmente en enero y julio**. Ambas se identifican como Energía Abierta/CNE.

**PROPUESTA.** No codificar una periodicidad fija basada solamente en esos textos. El proceso de ingesta debería verificar fecha de archivo y conservar el último conjunto válido.

### Datos.gob.cl

**HECHO VERIFICADO.** Al 26-11-2026, la organización “Comisión Nacional de Energía” en Datos.gob.cl mostraba cuatro datasets, todos del ámbito eléctrico; no aparecía en ese catálogo una copia vigente de Bencina en Línea o de precios de combustibles líquidos. Los cuatro datasets declaraban licencia Creative Commons Attribution.

**HECHO VERIFICADO.** Datos.gob.cl es un portal orientado a reutilización de datos públicos; los recursos individualmente pueden declarar licencias como Creative Commons Attribution. Sin embargo, **la licencia de un dataset de Datos.gob.cl no puede extrapolarse automáticamente a `api.cne.cl` ni a Bencina en Línea**.

### ENAP y MEPCO

**HECHO VERIFICADO.** ENAP explica que su función es producción y comercialización mayorista. No regula ni fija los precios finales en estaciones. La estructura final incorpora paridad/importación, impuestos y margen de distribución.

**HECHO VERIFICADO.** El 19-11-2026 ENAP publicaba, por ejemplo, precios de paridad de US$822,64/m³ para gasolina 93, US$923,34/m³ para gasolina 97 y US$1.237,38/m³ para diésel. Son valores mayoristas de paridad y **no deben confundirse con CLP/litro pagado por un transportista**.

**HECHO VERIFICADO.** La CNE determina semanalmente precios de paridad y referencia MEPCO para gasolina automotriz, diésel y otros combustibles. Son insumos del mecanismo tributario de estabilización, no precios minoristas de estación.

## APIs, descargas y evidencia técnica

### API oficial CNE

Página principal: `https://api.cne.cl/`
Documentación: `https://apidocs.cne.cl/`
Consulta: 26-11-2026.

**HECHO VERIFICADO.** La portada señala “Acceso completo y gratuito a nuestro catálogo de datos” y “Regístrate y conecta tu aplicación”. También declara explícitamente “Datos de Estaciones de Servicio y precios de los combustibles vehiculares”.

**HECHO VERIFICADO.** Registro público disponible en `https://api.cne.cl/register`, solicitando nombre, correo electrónico, contraseña y confirmación. No se observó en ese formulario una condición de pago.

#### Endpoint de precios regionales

`GET https://api.cne.cl/api/ea/precio/combustibleliquido`

**HECHO VERIFICADO DOCUMENTALMENTE.** Requiere Bearer token y documenta respuesta JSON:

```text
success
data[]
  fecha
  anio
  mes
  region_nombre
  region_cod
  tipo_combustible
  precio_por_litro
total
```

El documento está rotulado “Desarrollando”.

**DATO FALTANTE.** No se logró una respuesta real `200` autenticada en esta investigación porque no se autorizó la creación de cuenta. Por ello no debe asumirse todavía que el endpoint está operacional en producción ni que acepta parámetros/filtros no expresamente documentados.

#### Estaciones

`GET https://api.cne.cl/api/v4/estaciones`

**HECHO VERIFICADO DOCUMENTALMENTE.** La documentación exige Bearer token. El ejemplo de respuesta publicado es únicamente `{}`, por lo que no permite verificar desde la documentación los campos concretos actualmente entregados.

#### Distribuidores

`GET https://api.cne.cl/api/v4/combustible/vehicular/distribuidores`

**HECHO VERIFICADO DOCUMENTALMENTE.** Protegido con Bearer. Respuesta documentada como arreglo de objetos con `nombre_distribuidor`.

#### Regiones

`GET https://api.cne.cl/api/region`

**HECHO VERIFICADO DOCUMENTALMENTE.** La documentación marca autenticación “Ninguno” y respuesta con `cod_region` y `nom_region`.

**DATO FALTANTE.** El intento de abrir directamente este endpoint mediante el navegador de investigación fue bloqueado por la infraestructura de acceso utilizada. Esto no permite concluir si el servidor estaba caído.

### API usada por Bencina en Línea en el navegador

Se encontraron referencias técnicas a `api.bencinaenlinea.cl`, incluyendo:

`/api/busqueda_estacion_filtro`
`/api/estacion_ciudadano/{id}`
`/api/estaciones/precios_combustibles/export_zonal`

**DATO FALTANTE / EVIDENCIA NO SUFICIENTE PARA PRODUCCIÓN.** Estas rutas aparecen documentadas principalmente por proyectos de terceros que inspeccionaron el tráfico del sitio. Aunque el dominio pertenece funcionalmente al sistema Bencina en Línea, **no se encontró documentación oficial de API, licencia, límite de uso o garantía de estabilidad para esos endpoints**. Por eso no deben adoptarse como API contractual solo porque sean públicamente accesibles.

**PROPUESTA.** Tratarlos únicamente como evidencia de que el frontend oficial consume datos estructurados, no como integración autorizada, hasta obtener confirmación documental de la CNE.

### Histórico y descargas

**HECHO VERIFICADO.** La CNE publica “Precio Mensual Regional de Combustibles Líquidos” en su página de estadísticas y Energía Abierta ofrece series históricas.

**HECHO VERIFICADO.** El Reporte Mensual CNE de octubre de 2026 contiene precios promedio de estaciones para septiembre de 2026 en diversas geografías. El pie aclara que se trata del “precio a público promedio en estaciones, obtenido del sistema de información de precios de la CNE”.

Esto confirma una distinción fundamental:

- **Precio efectivo retail de estación:** el informado por cada estación a Bencina en Línea.
- **Promedio estadístico:** promedio calculado a partir de estaciones y publicado por CNE.
- **Precio mayorista/regulatorio:** ENAP/PPI/MEPCO.

### Estado de la prueba solicitada por issue #20

**HECHO VERIFICADO.** El issue #20 permanece abierto, prioridad P1, y solicita confirmar obtención oficial y permitida, registro, tokens, endpoints, términos y fuente regional alternativa. Su criterio de aceptación permite “consulta de prueba exitosa, o un bloqueo documentado”.

**HECHO VERIFICADO.** No se creó una cuenta por restricción expresa del encargo.

**DATO FALTANTE.** No existe por ahora evidencia de una consulta autenticada real al API CNE.

**BLOQUEO DOCUMENTADO.** La documentación exige Bearer para los endpoints relevantes, y las condiciones actuales prohíben generar credenciales; adicionalmente, las llamadas HTTP públicas directas desde este entorno no pudieron resolver los hosts. Por tanto, una prueba real debe quedar como tarea posterior y separada, previa autorización del propietario.

## Metodología económica recomendada y ejemplos verificables

### Qué precio representa mejor un flete

**HECHO ECONÓMICO.** El costo real de combustible de una operación es:

`litros realmente consumidos × precio realmente pagado por litro`.

Por ello, ningún promedio oficial puede superar en precisión al comprobante real del transportista para una operación ya efectuada.

**PROPUESTA.** Para presupuestar antes del viaje:

| Alternativa | Representatividad | Problema principal | Recomendación |
|---|---|---|---|
| Precio efectivamente pagado | Máxima | Solo existe después de comprar o si usuario conoce su estación habitual | Prioridad máxima |
| Estación seleccionada | Muy alta | Puede desviarse si finalmente carga en otra | Segunda prioridad |
| Mediana comunal | Alta para operación local | Requiere suficientes estaciones | **Referencia automática preferida** |
| Promedio comunal | Alta | Más sensible a precios extremos | Útil como contraste |
| Mediana regional | Media-alta | Dilución geográfica | Fallback |
| Promedio regional | Media | Sensible a distribución de estaciones y extremos | Fallback oficial sencillo |
| Nacional | Baja para una operación concreta | Puede ocultar diferencias territoriales grandes | Último recurso |

**PROPUESTA.** Preferir **mediana** sobre promedio cuando la aplicación calcule un agregado propio de estaciones, porque reduce la influencia de un precio mal informado o excepcionalmente alto/bajo. El promedio oficial CNE debe conservarse intacto cuando se muestre explícitamente como “promedio CNE”.

### Ejemplo oficial de diferencias territoriales

El Reporte Mensual CNE de octubre de 2026, cuyos precios llegan a septiembre de 2026, publica:

| Geografía | 93 | 95 | 97 | Diésel |
|---|---:|---:|---:|---:|
| Antofagasta | $1.546/L | $1.580/L | $1.609/L | $1.374/L |
| Valparaíso | $1.404/L | $1.457/L | $1.517/L | $1.285/L |
| Metropolitana | $1.414/L | $1.458/L | $1.504/L | $1.280/L |
| Concepción | $1.460/L | $1.496/L | $1.533/L | $1.298/L |
| Puerto Montt | $1.511/L | $1.538/L | $1.568/L | $1.357/L |

**HECHO VERIFICADO.** Para gasolina 93, Antofagasta estaba $132/L sobre la Metropolitana, aproximadamente **9,3 % más**. Para diésel, la diferencia era $94/L, aproximadamente **7,3 %**. Fuente y período: CNE, precios promedio a público en estaciones, septiembre de 2026, publicados en reporte de octubre; consulta 26-11-2026.

**HECHO VERIFICADO.** Puerto Montt superaba a RM en $97/L para 93 —aproximadamente **6,9 %**— y en $77/L para diésel —aproximadamente **6,0 %**— en el mismo período y metodología.

Un vehículo que consuma 80 litros en un viaje puede, usando el primer ejemplo, enfrentar alrededor de **$10.560 de diferencia** solo por una brecha de $132/L. **ESTIMACIÓN aritmética**, no medición de un viaje real.

Esto demuestra que utilizar un único precio nacional puede introducir errores materialmente relevantes.

### Comunas y estaciones

**HECHO VERIFICADO.** La plataforma oficial tiene granularidad comunal y por estación.

**DATO FALTANTE.** No fue posible recuperar en esta sesión un conjunto comunal actual directamente desde una API oficial documentada y autorizada que permitiera calcular una diferencia comuna–región sin recurrir a intermediarios.

Se localizaron sitios independientes que reproducen datos CNE y mostraban, por ejemplo, precios de Providencia del 25-11-2026, pero **no se utilizan aquí como prueba definitiva**, en cumplimiento del requisito de priorizar evidencia primaria.

### Viajes interregionales

**PROPUESTA.** Para una cotización entre regiones, no usar automáticamente el promedio de destino ni una media simple de ambos extremos. La pregunta correcta es **dónde espera cargar el vehículo**.

Un esquema práctico:

1. Si el usuario indica estación o precio habitual, usarlo.
2. Si normalmente carga antes de salir, usar referencia de comuna de origen.
3. Si la autonomía obliga a repostar en ruta, ponderar cada precio por litros estimados a cargar en cada zona.
4. Si no existe información suficiente, usar la referencia regional del origen y mostrar que se trata de una estimación.
5. Guardar el precio y fuente utilizados dentro de la cotización para que una actualización futura no cambie retrospectivamente su resultado.

### Frescura y anomalías

**PROPUESTA.** Cada valor automático debe almacenar: `price`, `fuel`, `source`, `source_level`, `territory`, `observed_at`, `fetched_at`, `sample_size`, `aggregation_method` y `status`.

Un precio de estación antiguo **no necesariamente es incorrecto**, porque la regulación obliga a informar cuando el valor cambia, no a reenviar diariamente el mismo precio.  Por ello, no conviene eliminar automáticamente una estación solo porque su fecha sea antigua.

Para un agregado comunal propio conviene:

- excluir precios no numéricos, cero y valores fuera de rangos físicamente plausibles;
- separar **asistido** y **autoservicio** cuando estén disponibles;
- exigir un número mínimo de observaciones antes de publicar mediana;
- comparar valores extremos con mediana/MAD o IQR;
- no corregir silenciosamente el dato oficial: marcarlo como atípico y excluirlo únicamente del agregado;
- conservar el valor bruto para auditoría.

Todas esas reglas son **PROPUESTAS**, no reglas CNE.

## Condiciones legales, riesgos y datos no verificados

### Carácter público no equivale automáticamente a licencia comercial

**HECHO VERIFICADO.** La Resolución CNE señala que, conforme al artículo 30 de la Ley de Protección al Consumidor, los precios de combustibles expendidos al público tienen carácter de información pública.

**HECHO VERIFICADO.** La CNE puede publicar los precios por estación.

**DATO FALTANTE.** Ninguna de esas dos disposiciones, por sí sola, establece una licencia API que autorice expresamente a terceros a:

- almacenar indefinidamente los datos;
- redistribuirlos masivamente;
- generar una base histórica propia;
- incorporarlos en un servicio comercial;
- republicar información bajo una licencia propia.

Por eso no debe afirmarse “uso comercial autorizado” todavía.

### Política de Bencina en Línea

**HECHO VERIFICADO Y RELEVANTE.** La política oficial de la **aplicación móvil** Bencina en Línea indica que las personas usuarias pueden revisar la información y utilizarla “exclusivamente para fines particulares y no comerciales”. La misma página aclara que se trata de condiciones de la aplicación móvil.

**DATO FALTANTE / RIESGO LEGAL.** No está demostrado que esa restricción sea la licencia de `api.cne.cl`; tampoco puede ignorarse. Para una aplicación pública de terceros debe obtenerse o localizarse una condición específica de la API antes de producción.

La aplicación actualmente proyectada es gratuita, pero “gratuita” y “no comercial” no son necesariamente equivalentes jurídicamente.

### Datos.gob.cl

**HECHO VERIFICADO.** Los datasets allí publicados pueden tener una licencia individual como Creative Commons Attribution, cuyo alcance permite reutilización según sus términos.

**DATO FALTANTE.** El dataset de combustibles requerido no estaba publicado en el catálogo CNE de Datos.gob.cl localizado el 26-11-2026. Por tanto, no existe base para heredar esa licencia al API de combustible.

### Riesgos principales

**HECHO VERIFICADO / RIESGO.** La estación, no la CNE, responde por la exactitud de lo informado.

**HECHO VERIFICADO / RIESGO.** El endpoint de precios regionales aparece como “Desarrollando”.

**DATO FALTANTE / RIESGO.** No se conoce SLA, rate limit, política de versionado ni duración de token.

**DATO FALTANTE / RIESGO.** No se obtuvo licencia específica de reutilización comercial de la API.

**HECHO VERIFICADO / RIESGO.** Las publicaciones mensuales tienen rezago respecto del precio efectivo actual; el reporte de octubre de 2026 muestra precios hasta septiembre.

**RIESGO.** Si se toma una estación extraordinariamente barata como referencia general, la aplicación puede subestimar el costo de un usuario que no puede o no suele cargar allí.

**RIESGO.** Gasolina 95 aparece en el sistema minorista CNE, pero las referencias regulatorias ENAP/MEPCO se estructuran principalmente en torno a 93/97 y diésel; no debe interpolarse un precio retail 95 desde ENAP.

## Propuesta de integración, contingencia, viabilidad y criterios de aceptación

### Arquitectura propuesta

**PROPUESTA.** No exponer el token CNE en React.

Flujo recomendado:

`CNE API → Cloudflare Worker/Cron → validación → caché/Supabase → endpoint propio → React`

Cloudflare tendría la única credencial y React nunca llamaría directamente al API protegido.

El proyecto existente ya usa React/TypeScript, Cloudflare Worker y Supabase; el repositorio indica que el Worker sirve la aplicación y rutas API y que Supabase se utiliza con Postgres/RLS. Fuente: repositorio, consulta 26-11-2026.

**PROPUESTA.** Guardar dos capas:

`fuel_price_current`: último precio/referencia utilizable.
`fuel_price_snapshots`: registros históricos necesarios para auditoría.

Una cotización debe copiar el precio utilizado a su propio registro, en lugar de resolver posteriormente una FK hacia “precio actual”.

Ejemplo conceptual:

```text
fuel_type: DIESEL
price_clp_l: 1470
source: CNE
source_level: COMUNA
aggregation: MEDIAN
territory: Santiago
observed_at: ...
fetched_at: ...
quote_price_locked: true
```

No es una implementación, solo modelo lógico.

### Frecuencia

**PROPUESTA inicial.** 4–6 consultas programadas diarias una vez habilitada y validada la API.

Con 6 al día:

`6 × 30 = ~180 consultas/mes a CNE`

Estas consultas serían prácticamente independientes del número de usuarios si se descarga un conjunto suficientemente amplio en cada ejecución.

Si se requiere precisión de estación casi en tiempo real, puede reducirse TTL; antes debe verificarse el límite oficial de API.

### Contingencias

**PROPUESTA.**

Estado normal: dato CNE reciente → mostrar automáticamente.

Primera falla: mantener último valor válido y marcar “actualizado hace X horas”.

Falla prolongada: bajar de estación/comuna a agregado regional almacenado.

Sin dato regional reciente: mantener valor anterior con advertencia visible.

Sin referencia confiable: requerir precio manual.

Nunca sustituir silenciosamente un valor.

**PROPUESTA.** TTL operativo:

- actualización objetivo: 4 horas;
- aviso de frescura: >12 h sin actualización satisfactoria;
- degradación explícita: >24 h;
- no borrar la última observación útil.

Son criterios de diseño, no requisitos oficiales.

### Costos de infraestructura

Cloudflare Workers Free, al 26-11-2026, incluye **100.000 requests/día** y 10 ms de CPU por invocación. Cloudflare aclara además que los subrequests salientes de un Worker no se facturan como requests independientes.

Supabase Free, al 26-11-2026, anuncia **$0/mes**, 500 MB de base de datos, API requests ilimitadas, 5 GB de egress y 500.000 invocaciones de Edge Functions incluidas.

**HECHO VERIFICADO.** Esas son cuotas publicadas, no una garantía de que la cuenta del proyecto tenga capacidad restante.

Supuesto para estimar carga propia:

- 12 consultas de precio por usuario activo/mes;
- una llamada de cliente genera una request al Worker;
- actualización CNE cada 4 horas = 180/mes;
- no se cuentan otras funciones de la aplicación.

| Usuarios mensuales | Requests frontend estimadas | Consultas CNE | Promedio Worker/día | Costo incremental estimado |
|---:|---:|---:|---:|---:|
| 100 | 1.200/mes | 180/mes | ~46/día | **$0 CLP estimado** |
| 1.000 | 12.000/mes | 180/mes | ~406/día | **$0 CLP estimado** |
| 10.000 | 120.000/mes | 180/mes | ~4.006/día | **$0 CLP estimado** |

**ESTIMACIÓN.** Los tres escenarios quedan muy por debajo de 100.000 requests/día de Workers bajo esos supuestos.

**ESTIMACIÓN.** El almacenamiento de unas pocas observaciones territoriales por combustible sería trivial frente a 500 MB, siempre que no se archive cada respuesta masiva de cada estación indefinidamente.

**DATO FALTANTE.** El costo de la API CNE se describe como gratuito en la portada, pero no se encontró una tabla contractual de cuotas o precios.

### Criterios de aceptación recomendados para issue #20

**PROPUESTA.** No autorizar implementación productiva hasta cumplir conjuntamente:

- **API real:** registrar cuenta solo tras autorización del propietario y obtener al menos una respuesta `200` real de un endpoint de precio.
- **Autenticación:** documentar emisión, duración, renovación y revocación de token.
- **Cuotas:** obtener fuente oficial de límites o confirmación escrita de que no existen límites publicados.
- **Campos:** verificar con respuesta real que se dispone de combustible, territorio, precio y fecha necesarios.
- **Cobertura:** confirmar 93, 95, 97 y diésel.
- **Licencia:** encontrar términos específicos de la API o confirmación oficial de CNE sobre almacenamiento, procesamiento y exhibición en una aplicación pública gratuita.
- **Uso comercial:** aclarar expresamente si se permite reutilización comercial; no inferirla de “información pública”.
- **Frescura:** comprobar frecuencia real mediante dos o más consultas separadas y comparar `fecha`/datos.
- **Fuente alternativa:** descargar y validar al menos un archivo oficial de precios regionales/históricos.
- **Anomalías:** definir validación y mínimo de estaciones para cualquier agregado propio.
- **UI:** mostrar fuente, territorio, fecha y condición “precio de referencia”.
- **Override:** permitir siempre ingreso manual.
- **Historial:** inmovilizar en cada cotización el precio usado, fuente, fecha y metodología.
- **Fallback:** la caída de CNE no debe impedir cotizar manualmente.
- **Seguridad:** credencial API exclusivamente en Cloudflare Secret/server-side.
- **Costo:** configurar un patrón de caché central, sin llamadas CNE por usuario.

Mientras falten licencia y prueba autenticada, el estado prudente de #20 es **“investigación avanzada, integración aún bloqueada”**.

## Bibliografía y registro de consulta

Todas las siguientes fuentes fueron consultadas el **26-11-2026**, salvo fecha editorial indicada:

**Comisión Nacional de Energía — API Combustibles.**
`https://api.cne.cl/`
Acceso gratuito declarado, registro y catálogo de Bencina/Gas/Parafina.

**CNE — Formulario de registro API.**
`https://api.cne.cl/register`
Campos de registro y contacto `soporteapi@cne.cl`.

**CNE — Documentación API: Combustibles Líquidos.**
`https://apidocs.cne.cl/combustibles-liquidos-23961818e0`
`GET /api/ea/precio/combustibleliquido`, Bearer y esquema.

**CNE — Documentación API: Lista de estaciones.**
`https://apidocs.cne.cl/`
`GET /api/v4/estaciones`.

**CNE — Documentación API: distribuidores.**
`https://apidocs.cne.cl/lista-distribuidores-combustible-vehicular-22979397e0`


**CNE — Documentación API: regiones.**
`https://apidocs.cne.cl/lista-regiones-22972195e0`
`GET /api/region`; autenticación “Ninguno”.

**CNE — Resolución Exenta N.º 492/2023.**
`https://www.cne.cl/wp-content/uploads/2023/10/Rex-CNE-N-492-2023_BEL-2.0.pdf`
Publicada en octubre de 2023. Sistema Bencina en Línea, obligación y exactitud.

**Biblioteca del Congreso Nacional — texto normativo Resolución 492.**
`https://www.bcn.cl/leychile/navegar?idNorma=1197078`
Texto consolidado de obligaciones, definición de precio y responsabilidades.

**CNE — Bencina en Línea, aplicación oficial.**
`https://appbencinaenlinea.cne.cl/`
Cobertura geográfica, precios y carácter gratuito.

**CNE — Política de Bencina en Línea.**
`https://appbencinaenlinea.cne.cl/politica`
Incluye cláusula de uso particular/no comercial de la aplicación móvil.

**CNE — Estadísticas de Hidrocarburos.**
`https://www.cne.cl/estadisticas/hidrocarburo/`
Precios regionales, paridad, márgenes y demás series.

**Energía Abierta — Hidrocarburos.**
`https://energiaabierta.cne.cl/categorias-estadistica/hidrocarburos`
Históricos, Bencina en Línea y series de precios.

**Energía Abierta — Precios Históricos de Bencina en Línea.**
`https://energiaabierta.cl/datasets-estadistica/precios-historicos-de-bencina-en-linea/`
Publicación original 10-03-2022; declara actualización semestral.

**CNE — Reporte Mensual Sector Energético octubre 2026.**
`https://www.cne.cl/wp-content/uploads/2026/10/RMensual_v202610.pdf`
Precios promedio de septiembre de 2026 y comparaciones territoriales.

**CNE — Reporte de precios de combustibles 2026.**
Publicación julio 2026.
`https://www.cne.cl/prensa/prensa-2026/07-julio-2026/bencina-en-linea-presenta-nuevo-reporte-interactivo-para-monitorear-la-evolucion-de-los-precios-de-los-combustibles/`

**ENAP — Estructura de precios.**
`https://www.enap.cl/estructura-de-precios`
Mayorista, paridad, impuestos y margen de distribución.

**ENAP — Tabla de precios de paridad.**
`https://www.enap.cl/informacion-comercial/tabla-de-precios-de-paridad`
Datos hasta 19-11-2026.

**CNE — MEPCO 2026.**
`https://www.cne.cl/tarificacion/hidrocarburos/mecanismo-de-estabilizacion-de-precios-de-los-combustibles-mepco/2026-2/`
Metodología y periodicidad semanal.

**Datos.gob.cl — CNE.**
`https://datos.gob.cl/organization/comision-nacional-de-energia`
Catálogo y licencias declaradas.

**Datos.gob.cl — términos.**
`https://datos.gob.cl/terms_and_conditions`
Portal público de datos abiertos.

**Cloudflare — Workers Limits/Pricing.**
`https://developers.cloudflare.com/workers/platform/limits/`
`https://developers.cloudflare.com/workers/platform/pricing/`
Documentación actualizada en 2026; Free 100.000 requests/día.

**Supabase — Pricing/Billing.**
`https://supabase.com/pricing`
`https://supabase.com/docs/guides/platform/billing-on-supabase`
Free $0, 500 MB DB, API ilimitada bajo las condiciones del plan.

**Repositorio del proyecto.**
`https://github.com/ratatecuala/calculadora-de-costos-log`
Arquitectura React/TypeScript/Cloudflare/Supabase y límites de autorización.

**Issue #20.**
`https://github.com/ratatecuala/calculadora-de-costos-log/issues/20`
Abierto el 16-11-2026; P1; investigación de API CNE.
