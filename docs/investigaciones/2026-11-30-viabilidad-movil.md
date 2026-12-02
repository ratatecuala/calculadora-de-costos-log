> **Archivo documental de Deep Research — 30-11-2026.** Refs: #20, #21, PR #66, PR #69. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

> **Marco vigente:** el contrato Modo Ruta 1.1.1 y A-101/A-102 prevalecen sobre propuestas del informe. No se inicia ni reanuda un viaje automáticamente. No se habilitan APIs ni GPS en A1.

# Viabilidad tecnológica de una aplicación móvil de costos de transporte en Chile

**Fecha de consulta:** 30 de noviembre de 2026.
**Alcance:** Android como primera plataforma, con arquitectura preparada para iOS. No se contrataron, activaron ni modificaron servicios. Los costos indicados corresponden a precios/documentación pública vigente a la fecha de consulta.

## Conclusión ejecutiva

La aplicación es **técnicamente viable** con un MVP de costo recurrente muy bajo si se adopta una arquitectura local-first: GPS durante un viaje iniciado explícitamente por el usuario, cálculo local de distancia y detección de pórticos, tarifas TAG almacenadas como datos versionados, OCR en el dispositivo y Waze mediante Deep Links. Esta combinación evita depender de una API de navegación pagada para cada viaje y reduce la transferencia de datos sensibles. Android permite seguimiento continuo mediante `FusedLocationProviderClient` y un servicio en primer plano de tipo `location`, aunque exige notificación permanente y cumplimiento estricto de permisos y políticas de Google Play.

El mayor problema técnico **no es el GPS**, sino la información de peajes. La Dirección General de Concesiones publica oficialmente las tarifas 2026 de autopistas urbanas, Ruta 5 y rutas transversales, pero no se encontró durante esta investigación una API pública nacional, actual y normalizada que entregue simultáneamente coordenadas de cada pórtico, sentido, categoría, franja horaria y tarifa vigente. Las tarifas dependen de concesión, tramo, hora, tipo de día y categoría vehicular, y se reajustan según cada contrato.

Para navegación existen tres caminos distintos. **Waze Deep Links** es suficiente para abrir navegación sin recibir telemetría; el antiguo Waze Transport SDK dejó de recibir soporte el **1 de noviembre de 2026**. **Navigation SDK** permite navegación integrada y notificaciones de cambio de ruta, pero es pagado después de su cuota gratuita. Finalmente, **Navigation Connect API** sí existe con ese nombre exacto y actualmente está en **Preview**: enlaza la app con Google Maps o Waze y devuelve ubicación, ETA y estado del viaje al backend. Chile figura con buena cobertura para conducción y tráfico. Navigation Connect no cobra durante Preview, pero requiere facturación habilitada, OAuth, backend y consentimiento del conductor, y por ser pre-GA no conviene convertirlo todavía en una dependencia crítica del MVP.

La recomendación es, por tanto, **no construir el MVP alrededor de Google Maps Navigation ni Navigation Connect**. La primera versión puede registrar el trayecto real por GPS, estimar costos y pórticos localmente y abrir Waze para navegación. Routes API, Navigation SDK o Navigation Connect pueden incorporarse después como funciones opcionales cuando exista evidencia de que justifican su costo o complejidad.

## GPS, rutas y navegación

### GPS en segundo plano en Android

Para un viaje activo, la opción técnicamente más sólida es `FusedLocationProviderClient` de Google Play services más un **Foreground Service de tipo `location`**, iniciado mientras la aplicación es visible y como consecuencia de una acción del usuario, por ejemplo **“Iniciar viaje”**. Un servicio en primer plano mantiene acceso a ubicación aunque la pantalla se apague y muestra una notificación persistente. Android limita fuertemente las actualizaciones de apps realmente relegadas al background; desde Android 8 una app sin foreground service puede recibir posiciones sólo unas pocas veces por hora.

`ACCESS_BACKGROUND_LOCATION` existe desde Android 10 para los casos que realmente necesitan ubicación cuando la aplicación no se encuentra en una situación de foreground. Google Play exige que la ubicación en segundo plano sea parte de la funcionalidad principal, tenga beneficio claro para el usuario y se solicite con el mínimo alcance necesario. Para este producto es preferible diseñar el viaje como una sesión **explícita, perceptible y terminable por el usuario**, lo que encaja mejor con las reglas de foreground services.

No existe una precisión universal que pueda atribuirse a este mecanismo. La precisión dependerá del teléfono, entorno, permisos concedidos, disponibilidad GNSS y configuración energética. Por ello, valores como frecuencia de muestreo, filtros de precisión y consumo de batería deben determinarse mediante pruebas de campo, no fijarse como “precisión garantizada”.

### Detección de cambios de ruta

Hay tres niveles posibles:

**Sin API externa:** almacenar una ruta planificada y comparar cada nueva posición contra su corredor. La ruta inicial puede venir de un motor propio basado en OpenStreetMap/OSRM. OSRM es software abierto BSD-2-Clause y dispone de servicios de routing y `Match` para ajustar trazas GPS a la red vial. Los datos de OpenStreetMap son ODbL, con requisitos de atribución y de compartición de determinadas bases derivadas.

**Navigation SDK de Google:** expone `Navigator.RouteChangedListener`, que notifica cuando cambia la ruta activa. Se factura por destino solicitado; los cambios posteriores de ruta por tráfico o desvío no generan un cobro adicional una vez obtenida la ruta.

**Navigation Connect:** permite recibir telemetría desde las apps Google Maps o Waze sin incorporar una interfaz de navegación dentro de la aplicación. Google documenta ubicación, ETA, distancia restante y estado. El producto se encuentra en Preview. La documentación actual presenta una inconsistencia específica: la página general describe detección de desviaciones para Waze, mientras páginas más recientes de requisitos/telemetría muestran requisitos/versiones que han cambiado durante el Preview. Por ello, cada combinación Google Maps/Waze + Android/iOS debe volver a validarse antes de implementar esa función.

### Google Routes API

Routes API está disponible mediante Google Cloud, exige facturación habilitada y API key u OAuth. `Compute Routes` se cobra por solicitud y `Route Matrix` por elemento. Actualmente los niveles globales principales son: Essentials con **10.000 solicitudes mensuales sin cargo y USD 5/1.000** en el primer tramo pagado; Pro con **5.000 gratis y USD 10/1.000**; Enterprise con **1.000 gratis y USD 15/1.000**. Las funciones utilizadas determinan el SKU.

Routes API sirve bien para distancia planificada, ETA, alternativas y comparación planificado/real. Sin embargo, no debería convertirse en la fuente maestra de tarifas TAG chilenas. Los servicios de peajes de Google sólo entregan precios donde existe cobertura específica y sus resultados están sujetos a restricciones y términos de Google. Además, el contenido de Google Maps tiene limitaciones de almacenamiento y redistribución; por ejemplo, determinadas coordenadas devueltas por Routes sólo cuentan con una excepción temporal de almacenamiento de hasta 30 días.

### Navigation Connect y Waze

El nombre oficial comprobado es **Navigation Connect API**. Es un servicio REST de backend, categoría Routes, estado **Preview**, que crea un viaje y genera un token utilizado para abrir Google Maps o Waze. La navegación sigue ocurriendo en la aplicación de Google/Waze, mientras el backend puede recibir datos del viaje. Chile figura con buena calidad para tráfico y rutas en automóvil.

En Preview el uso de Navigation Connect tiene **cargo API de USD 0**, aunque es obligatorio habilitar facturación y Pub/Sub —si se usa— se cobra por separado. Google publica como referencia precios esperados post-GA: Pro tendría 5.000 viajes gratuitos y USD 5/1.000 en el primer tramo; Enterprise 1.000 gratuitos y USD 25/1.000. Esa tabla no equivale a un compromiso de precio futuro.

El conductor debe autorizar el envío de datos y volver a confirmar su consentimiento cada doce meses. Si no acepta, la navegación funciona pero Navigation Connect no transmite telemetría. Las versiones mínimas documentadas actualmente incluyen Waze 5.15.5 y Google Maps Android 26.14 para funcionalidad básica.

Para una integración sencilla y sin retorno de datos, **Waze Deep Links** permite abrir Waze, buscar un destino o iniciar navegación. El antiguo Waze Transport SDK ya no es una opción para un proyecto nuevo: Google informa que su soporte terminó el **1 de noviembre de 2026**, y que ya no acepta nuevas inscripciones ni descargas del SDK.

## TAG, pórticos, peajes y combustible

### Detección local de pórticos

La API de geofencing estándar de Android **no es apropiada como detector primario de paso por pórticos**. Google recomienda geocercas de aproximadamente 100–150 metros, y documenta latencias de alrededor de 2–3 minutos bajo límites de background; además, cada aplicación tiene un máximo de 100 geocercas activas por usuario. Eso puede servir para presencia en una zona, pero no para determinar con precisión operacional que un vehículo cruzó un pórtico concreto en determinado sentido y segundo.

La alternativa propuesta —**experimental hasta validarla en terreno**— es representar cada pórtico mediante una línea o corredor dirigido y procesar localmente la traza del viaje:

1. Guardar coordenadas del pórtico, sentido vial, concesión y versión de la fuente.
2. Comparar el segmento entre la posición GPS anterior y la nueva con la línea/corredor.
3. Validar que rumbo y sentido sean compatibles.
4. Interpolar una hora estimada de cruce entre ambos puntos.
5. Aplicar un bloqueo temporal/espacial para evitar duplicados.
6. Consultar la tabla tarifaria vigente según fecha, hora, tipo de día y categoría vehicular.
7. Registrar el paso como **estimado**, junto con nivel de confianza y fuente.

Este enfoque no tiene una precisión empírica que pueda declararse antes de realizar pruebas reales; su ventaja es que permite medir explícitamente falsos positivos, falsos negativos y error temporal.

### Automatización de TAG y peajes

La Dirección General de Concesiones mantiene una página central de **Peajes y Pórticos** que, al 30 de noviembre de 2026, reúne documentos oficiales 2026 para autopistas urbanas, Ruta 5 Norte, Ruta 5 Sur y rutas transversales, y ofrece descargas agrupadas. Es la mejor fuente normativa encontrada para construir el motor tarifario.

El problema es la estructura: la tarifa efectiva puede depender de concesión, tramo, hora, día y categoría del vehículo, y cada contrato tiene sus propias reglas de reajuste. Por ello, la aplicación necesita convertir las publicaciones oficiales a un esquema interno versionado con, como mínimo, `concesion`, `portico`, `sentido`, `categoria`, `tipo_tarifa`, `hora_desde`, `hora_hasta`, `tipo_dia`, `valor`, `vigente_desde`, `vigente_hasta`, `fuente` y `fecha_fuente`.

La automatización debe ser **semi-automática al inicio**: descargar documentos oficiales, extraer tablas, comparar cambios con la versión anterior y exigir revisión humana antes de publicar una nueva tabla tarifaria. La razón es que las fuentes oficiales no constituyen hoy una API nacional uniforme y estable.

### Conciliación con cobros efectivos

Las concesionarias sí exponen los cobros reales a sus clientes, pero principalmente mediante oficinas virtuales autenticadas. Costanera Norte permite revisar boletas y tránsitos mediante RUT y clave, y su boleta contiene detalle de peajes facturados; Vespucio Sur ofrece estado de cuenta, boletas y detalle de tránsitos, incluso con horario y tarifa en sus vistas de tránsitos.

No se encontró en la documentación oficial revisada una **API pública nacional y autenticada** para descargar los cargos TAG efectivos de todas las concesionarias. Por ello, automatizar accesos mediante scraping de portales privados no debería formar parte del MVP: añadiría fragilidad, gestión de credenciales y riesgos contractuales.

La alternativa viable es una conciliación posterior a partir de **documentos entregados por el usuario**: PDF, boleta, CSV si una concesionaria lo ofrece o una foto/captura. Cada registro estimado se puede comparar con el cargo efectivo por concesión, patente/vehículo, fecha-hora y monto, conservando estados `estimado`, `confirmado`, `diferencia` y `sin_match`.

### API oficial CNE para combustible

La Comisión Nacional de Energía mantiene una **API oficial de combustibles** con “acceso completo y gratuito”, pero exige registro para obtener acceso. La documentación expone, entre otros, el endpoint `/api/ea/precio/combustibleliquido` mediante Bearer token, con campos como fecha, región, tipo de combustible y precio por litro. Bencina en Línea también publica ubicación de estaciones y precios, y Energía Abierta mantiene históricos de combustibles.

Existe, sin embargo, un bloqueo jurídico que debe aclararse antes de incorporar estos datos a un producto comercial. Energía Abierta describe sus datos como gratuitos, descargables y reutilizables, pero su política de privacidad contiene además una cláusula que limita la información disponible a fines “particulares y no comerciales”. Es una contradicción documental suficiente para **no asumir automáticamente permiso comercial**. Se recomienda solicitar confirmación escrita a CNE sobre las condiciones de reutilización de la API específica antes de un lanzamiento comercial.

Desde el punto de vista técnico, si el token de CNE es una credencial persistente no debería distribuirse dentro de la APK. Una arquitectura con backend mínimo que consulte CNE y entregue al móvil sólo los datos necesarios reduce el riesgo de extracción de la credencial.

## OCR, privacidad y compatibilidad futura

### OCR local

**ML Kit Text Recognition** es la opción más simple para el MVP. Google lo ofrece sin costo y el procesamiento de imágenes/texto ocurre en el dispositivo; los datos de entrada y los resultados no se envían a los servidores de Google. El SDK sí puede conectarse a Google para descargar/actualizar modelos y enviar métricas técnicas. El reconocimiento puede utilizar modelo incluido en la aplicación o descargado mediante Google Play services.

Para odómetros y TRIP, el flujo recomendado es cámara → recorte de zona → corrección de perspectiva/contraste → OCR → parser restringido a números y unidades → **confirmación manual del usuario**. Para boletas se puede extraer localmente fecha, litros, precio/litro, total, estación y kilometraje cuando exista. Google indica expresamente que calidad, resolución y enfoque de la imagen afectan el resultado, por lo que no existe base para afirmar una tasa de precisión hasta medirla con fotografías reales del mercado chileno.

**Tesseract** es la principal alternativa totalmente abierta. Está bajo Apache 2.0, admite uso comercial y modificación, pero requerirá más trabajo móvil, preprocesamiento y calibración que ML Kit.

### Google Play, seguridad y privacidad

Desde el **31 de agosto de 2026**, las nuevas aplicaciones y actualizaciones en Google Play deben apuntar a **Android 16 / API 36 o superior**; la extensión excepcional terminaba el 1 de noviembre de 2026, por lo que a la fecha de consulta ya no debe planificarse un nuevo lanzamiento bajo un target inferior.

Google Play exige una política de privacidad pública tanto en Play Console como dentro de la aplicación y una declaración Data Safety exacta. La ubicación es información sensible y debe solicitarse sólo en el alcance necesario. Si la app permite crear cuentas, debe existir un mecanismo dentro de la app y otro vía web para solicitar la eliminación de la cuenta y sus datos. Para foreground services en apps que apuntan a Android 14 o superior también se debe declarar su tipo y justificar su uso en Play Console.

Una ventaja del diseño local-first es que fotografías, OCR, trazas y cálculos pueden permanecer en el teléfono salvo que el usuario active sincronización. Para datos que sí se persistan o transmitan, Android recomienda HTTPS y Android Keystore para almacenar claves criptográficas de forma más resistente a extracción.

En Chile hay un cambio legal reciente que debe registrarse explícitamente: la Ley 21.719 sobre protección de datos **ya no entra en vigencia en diciembre de 2026**. La Ley 21.855, publicada en noviembre de 2026, trasladó su entrada en vigor al **15 de octubre de 2027**. Aunque todavía exista tiempo para adecuación, sería más eficiente diseñar desde el MVP considerando el estándar futuro en vez de reconstruir luego el modelo de consentimiento, retención y ejercicio de derechos.

### Preparación para iOS

Apple Core Location permite continuar una sesión de ubicación en segundo plano cuando la aplicación ha configurado correctamente esa capacidad y obtenido la autorización necesaria. Apple recomienda preferir “When in Use” siempre que sea suficiente y reservar “Always” para situaciones que realmente lo necesitan.

La arquitectura más segura para no quedar encerrado en Android es separar el núcleo común de las integraciones de plataforma. **Kotlin Multiplatform** permite compartir lógica de negocio entre Android e iOS manteniendo adaptadores nativos para GPS, cámara, notificaciones y navegación. JetBrains recomienda precisamente compartir módulos como motores de precios, validación y sincronización sin obligar a compartir toda la UI.

## Matriz comparativa

| Función / solución | API / licencia | Costo API conocido | Infraestructura | Complejidad | Precisión comprobable hoy | Estado | Viabilidad |
|---|---|---:|---|---|---|---|---|
| **Fused Location + Foreground Service** | Android / Google Play services | Sin tarifa por posición documentada | Puede operar local | Media | Sin valor universal; depende del dispositivo y entorno | Comprobado | **Alta** para MVP.  |
| **Android Geofencing para pórticos** | Android | $0 por API | Local | Baja-media | Google documenta latencias de minutos, no paso exacto | Comprobado, pero inadecuado para este caso | **Baja** como detector principal.  |
| **Cruce dirigido de pórtico con GPS** | Código propio | $0 | Local | Media-alta | Desconocida hasta pruebas de campo | Experimental | **Alta potencial** |
| **Routes API Essentials** | Google Maps Platform | 10.000 gratis/mes; luego USD 5/1.000 primer tramo | Backend recomendable | Media | Cobertura/routing del proveedor; no se atribuye error empírico propio | Comprobado | **Alta como opcional**, no necesaria para MVP.  |
| **Navigation SDK** | Google Maps Platform | 1.000 destinos gratis/mes; después USD 25/1.000 en primer tramo | Baja-media | Alta | Cambio de ruta expuesto por SDK; sin precisión de campo propia | Comprobado | **Media** por costo e integración.  |
| **Navigation Connect** | Google Maps Platform, Preview | $0 durante Preview; precios GA no definitivos | Backend obligatorio; Pub/Sub opcional y pagado aparte | Media-alta | Telemetría proporcionada por Google/Waze; requiere ensayo propio | Preview / pre-GA | **Media para piloto, baja como dependencia crítica**.  |
| **Waze Deep Links** | Waze | Sin tarifa de API indicada | Ninguna | Baja | Sólo abre navegación; no devuelve telemetría | Comprobado | **Muy alta para MVP**.  |
| **Waze Transport SDK** | Waze | N/A | N/A | N/A | Soporte terminado | Retirado para nuevos proyectos | **No viable**.  |
| **OSRM + OpenStreetMap** | BSD-2 + ODbL | Software/datos sin licencia pagada | Servidor propio si se usa en producción | Alta | Debe validarse con calles y restricciones chilenas | Comprobado como tecnología | **Media-alta** si se quiere independencia de Google.  |
| **MOP / concesionarias para tarifas** | Fuentes oficiales | Sin costo de acceso observado | Extracción y versionado propios | Alta | Tarifa oficial; automatización debe verificarse | Comprobado como fuente | **Alta y necesaria**.  |
| **Conciliación automática TAG vía API nacional** | No encontrada | No determinado | No determinado | Alta | No evaluable | Bloqueada | **Baja hoy** |
| **Importación de boleta/detalle TAG** | Documentos del usuario | $0 de API | Local o backend propio | Media | Cobro efectivo según documento | Comprobable | **Alta**.  |
| **API CNE combustibles** | API oficial CNE | Acceso declarado gratuito; requiere registro | Backend pequeño recomendable | Baja-media | Dato oficial; frecuencia depende del dataset | Comprobado técnicamente | **Alta**, condicionada a aclarar reutilización comercial.  |
| **ML Kit OCR local** | Google ML Kit | $0 | Sin servidor OCR | Media | No cuantificada; depende de imagen | Comprobado | **Alta**.  |
| **Tesseract OCR** | Apache 2.0 | $0 | Local | Alta | No cuantificada sin dataset propio | Comprobado | **Media-alta** como alternativa abierta.  |

Los costos de **desarrollo** no pueden expresarse responsablemente en CLP sin conocer equipo, tecnología y alcance; la matriz usa complejidad relativa. Los costos de **infraestructura** pueden mantenerse prácticamente nulos para un prototipo local, pero aumentan si se incorporan cuentas, sincronización, OSRM propio, Navigation Connect o un proxy de CNE. Los “free caps” de Google no eliminan el requisito de tener facturación habilitada cuando el producto lo exige.

## Arquitectura MVP y validación recomendada

La arquitectura de menor riesgo es una aplicación **local-first** con cinco componentes centrales: `TripSession`, encargado de iniciar/finalizar el viaje y mantener el foreground location service; `TripRecorder`, que almacena timestamp, posición, rumbo, velocidad y precisión declarada por el sistema; `TollDetector`, que detecta cruces dirigidos; `TariffEngine`, que calcula el valor desde una base local versionada; y `OCR`, que procesa odómetro, TRIP y boletas en el dispositivo. Para navegación, el MVP sólo necesita un botón que abra Waze mediante Deep Link. El backend puede quedar restringido inicialmente a sincronización opcional y, si se aprueba el uso de CNE, a proteger la credencial de su API. Las funciones comunes de tarifas, conciliación y validación pueden aislarse desde el inicio para compartirlas posteriormente con iOS mediante Kotlin Multiplatform.

La detección de pórticos debe considerar una base propia derivada de fuentes oficiales con **vigencia temporal y procedencia por registro**. No se debe sobrescribir una tarifa vieja con una nueva: cada versión tiene que conservarse para poder recalcular un viaje histórico correctamente. Las estimaciones deben etiquetarse separadamente de los cargos efectivos de las concesionarias. Esta distinción evita confundir una predicción del sistema con una deuda o cobro real. Las publicaciones del MOP muestran además que las tarifas pueden cambiar por año y contrato, por lo que el versionado es estructural, no opcional.

Antes de producción deben realizarse validaciones de campo específicas: seguimiento con pantalla apagada y distintas políticas de ahorro energético; pasadas reales por un mismo pórtico en ambos sentidos; vías paralelas y enlaces cercanos para medir falsos positivos; comparación de timestamp estimado contra detalle de tránsito; pruebas de cada banda tarifaria y categoría vehicular; fotografías reales de tableros diurnas/nocturnas para OCR; y conciliación de viajes estimados contra boletas efectivas. Las métricas a registrar son pérdida de puntos GPS, consumo de batería, error de distancia, precisión/recall de detección de pórticos, duplicados, error temporal, tasa de lectura OCR exacta y porcentaje de cobros conciliados. **No existe todavía evidencia propia que permita asignar porcentajes a esas métricas.**

Los bloqueos que deben resolverse antes de escalar son: obtener o construir un inventario nacional actual de coordenadas y sentidos de pórticos; establecer un proceso confiable de actualización de tarifas MOP/concesionarias; aclarar por escrito la licencia de reutilización comercial de la API CNE; definir una estrategia legal para conciliación de TAG sin automatizar accesos privados; y decidir si Navigation Connect deja de ser Preview y ofrece condiciones suficientemente estables. Mientras esos puntos sigan abiertos, el núcleo de costos de combustible, distancia, OCR y estimación local de peajes puede desarrollarse independientemente de ellos.
