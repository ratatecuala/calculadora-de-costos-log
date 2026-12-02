> **Archivo documental de Deep Research — 16-11-2026.** Refs: #9, #15, #19. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

# Auditoría integral de Google Maps Platform para una calculadora gratuita de fletes en Chile

**Fecha de referencia: 16 de noviembre de 2026.** La investigación se limita a documentación oficial vigente de Google Maps Platform y Google Cloud. La lista global de precios consultada fue actualizada por Google el **11 de noviembre de 2026**; los Google Maps Platform Terms actuales indican como última modificación **26 de agosto de 2026** y los Service Specific Terms vigentes muestran una versión posterior a la de **28 de octubre de 2026**. ## Resumen ejecutivo y matriz de compatibilidad

La combinación técnica que mejor encaja con el producto es **Maps Embed API para visualización + Routes API `computeRoutes` Essentials para los cálculos normales y para la comparación “ruta normal vs evitar peajes” + Routes Pro exclusivamente cuando el usuario solicite tráfico**. Google confirma que Maps Embed es gratuito y sin límites de solicitudes, aunque exige proyecto con facturación habilitada y clave API válida. `computeRoutes` puede resolver Base → A → B → Base en **una sola solicitud**, usando Base como origen y destino y A/B como `intermediates`; cada parada genera su propio `RouteLeg`, por lo que se obtienen km y tiempo por tramo. Para comparar **dos recorridos completos Base → A → B → Base**, uno habitual y otro con `avoidTolls`, se necesitan **dos solicitudes `computeRoutes`**, porque `routeModifiers.avoidTolls` se aplica a toda una solicitud. `computeAlternativeRoutes=true` no resuelve este caso: Google no devuelve rutas alternativas cuando existen waypoints intermedios. Además, `avoidTolls` es una preferencia, no una garantía absoluta de ausencia de peajes. El principal obstáculo no es técnico sino contractual y económico. Google permite almacenar indefinidamente Place IDs y permite cachear latitud/longitud de Routes durante hasta 30 días, pero los términos actuales de Routes **no otorgan una excepción expresa para almacenar permanentemente `distanceMeters`, duración, polilíneas o tráfico**. El contrato general prohíbe cachear Google Maps Content salvo autorización expresa y también prohíbe crear contenido basado en Google Maps Content. Por ello, guardar permanentemente “72,4 km según Google” en historial o PDF no puede considerarse autorizado con suficiente seguridad jurídica. Tampoco es jurídicamente seguro afirmar, sin revisión adicional, que un **precio final calculado algorítmicamente a partir de una distancia Google puede almacenarse y redistribuirse indefinidamente**. El precio pertenece conceptualmente al negocio del usuario, pero la cláusula 3.2.3(c) prohíbe crear contenido basado en Google Maps Content y no contiene una excepción específica para cotizaciones de transporte. Es una cuestión de interpretación contractual que debe cerrarse con asesoría jurídica o confirmación contractual de Google antes de diseñar el historial permanente alrededor de esos datos. En Chile, Google documenta buena cobertura para **Geocoding, Traffic Layer y Driving Directions**, pero **Chile no aparece en la lista oficial de países con cálculo de precios de peajes**. Google puede detectar/rutear intentando evitar peajes, pero no debe usarse como fuente oficial del precio TAG/peaje chileno. Además, el routing específico para camiones grandes (`TRUCK`) solo está disponible actualmente en los 48 estados continentales de EE.UU. y Japón; por tanto, no es utilizable para camiones en Chile. ### Matriz de compatibilidad

| Requisito | Estado | Conclusión |
|---|---|---|
| Mostrar Google Maps integrado | **Confirmado** | Maps Embed API. Gratis, solicitudes ilimitadas. Requiere facturación habilitada y API key. |
| Base → A → B → Base | **Confirmado** | Una solicitud `computeRoutes`: Base=origin, A/B=intermediates, Base=destination. |
| Km/min por tramo | **Confirmado** | `routes[].legs[].distanceMeters`, `duration`, `staticDuration`. |
| Ruta habitual vs evitar peajes | **Confirmado** | Dos `computeRoutes`, una estándar y otra con `avoidTolls:true`. |
| Garantizar cero peajes | **No** | `avoidTolls` sesga la ruta; no garantiza eliminación del peaje. |
| Alternativas en un solo request Base-A-B-Base | **No** | `computeAlternativeRoutes` no devuelve alternativas con waypoints intermedios. |
| Tráfico solo bajo botón | **Confirmado y recomendable** | `TRAFFIC_AWARE`/`TRAFFIC_AWARE_OPTIMAL` activan Pro. |
| Tráfico en Chile | **Cobertura oficial favorable** | Chile figura con buena cobertura de Traffic Layer y Driving Directions; la documentación no promete precisión homogénea en cada carretera. |
| Precio de peajes chilenos | **No soportado oficialmente** | Chile no figura en la tabla de cálculo de peajes. |
| Routing específico de camiones Chile | **No disponible** | Large Vehicle Routing: EE.UU. continental y Japón únicamente. |
| Historial permanente de km Google | **Riesgo contractual alto** | No existe excepción expresa actual que autorice almacenar permanentemente `distanceMeters`. |
| Guardar Place IDs | **Sí** | Google permite cachear los Google ID admitidos, entre ellos `place_id` de Routes/Places. |
| PDF/WhatsApp con km Google persistentes | **No cerrable como permitido** | Requiere interpretación jurídica/licencia adicional. |

## Arquitectura técnica, Routes, tráfico y Maps Embed

### Flujo recomendado

La arquitectura inicial debería separar claramente **visualización**, **cálculo económico** y **persistencia**. Maps Embed recibe una clave restringida por sitio y muestra la ruta. El backend realiza llamadas a Routes con una credencial que no se exponga al navegador. Google recomienda restricciones HTTP referrer para claves de productos web y restricciones IP para servicios web; además advierte que el cliente es financieramente responsable del abuso de claves sin restricciones. El flujo sería: el usuario ingresa Base/A/B → el servidor llama a `computeRoutes` normal → llama a `computeRoutes` con `avoidTolls:true` → calcula costes propios en memoria → muestra ambas alternativas → el mapa Embed muestra una de ellas reconstruyendo origen/destino/waypoints → solo al pulsar “Actualizar tráfico” se realiza una petición Pro. Esta separación evita que cada edición de formulario dispare tráfico Pro. Maps Embed soporta `directions`, origen, destino, hasta 20 waypoints y el parámetro `avoid=tolls|highways`; el ejemplo oficial de Google usa precisamente `avoid=tolls`. Por tanto puede representar Base-A-B-Base y una variante con evitación de peajes. **Inferencia importante:** no existe en la documentación de Embed un mecanismo para inyectar directamente la polyline devuelta por Routes ni para seleccionar por identificador la misma ruta concreta calculada por `computeRoutes`. Usar exactamente los mismos puntos y la misma preferencia reduce discrepancias, pero **no permite garantizar identidad geométrica ni de km/min** entre el iframe y Routes. La cifra económica debe considerarse proveniente exclusivamente de Routes; el Embed debe etiquetarse como visualización orientativa. Esta conclusión se deriva de que Embed reconstruye rutas desde sus propios parámetros mientras Routes devuelve su propia polyline/legs. Maps Embed es gratuito con solicitudes ilimitadas y Google declara que no existen límites diarios ni de tasa corta para esta API. Aun así, el proyecto debe tener facturación habilitada. No se encontró una prohibición específica contra utilizar Embed en una aplicación comercial o gratuita; sí aplican íntegramente las License Restrictions y las obligaciones de atribución y términos al usuario. ### `computeRoutes` y Base-A-B-Base

Google admite hasta **25 waypoints intermedios**. Hasta 10 mantiene el SKU Essentials si no se activan otras funciones Pro; 11-25 eleva la solicitud a Pro. Cada waypoint intermedio de tipo stopover crea un `RouteLeg`. Para Base → A → B → Base:

```json
{
  "origin": {
    "address": "Base ficticia, Santiago, Chile"
  },
  "intermediates": [
    {
      "address": "Punto A ficticio, Ñuñoa, Chile"
    },
    {
      "address": "Punto B ficticio, Pudahuel, Chile"
    }
  ],
  "destination": {
    "address": "Base ficticia, Santiago, Chile"
  },
  "travelMode": "DRIVE",
  "routingPreference": "TRAFFIC_UNAWARE"
}
```

Un `fieldMask` mínimo apropiado sería:

```text
routes.distanceMeters,routes.duration,routes.staticDuration,routes.legs.distanceMeters,routes.legs.duration,routes.legs.staticDuration,geocodingResults
```

Google exige `fieldMask` para `computeRoutes` y desaconseja `*` en producción por latencia, estabilidad y tamaño de respuesta. Respuesta ficticia estructuralmente válida:

```json
{
  "routes": [
    {
      "distanceMeters": 68400,
      "duration": "5220s",
      "staticDuration": "5220s",
      "legs": [
        {
          "distanceMeters": 12400,
          "duration": "1080s",
          "staticDuration": "1080s"
        },
        {
          "distanceMeters": 31800,
          "duration": "2340s",
          "staticDuration": "2340s"
        },
        {
          "distanceMeters": 24200,
          "duration": "1800s",
          "staticDuration": "1800s"
        }
      ]
    }
  ]
}
```

La ruta sin peajes requiere otro request:

```json
{
  "origin": {
    "address": "Base ficticia, Santiago, Chile"
  },
  "intermediates": [
    {"address": "Punto A ficticio, Ñuñoa, Chile"},
    {"address": "Punto B ficticio, Pudahuel, Chile"}
  ],
  "destination": {
    "address": "Base ficticia, Santiago, Chile"
  },
  "travelMode": "DRIVE",
  "routingPreference": "TRAFFIC_UNAWARE",
  "routeModifiers": {
    "avoidTolls": true
  }
}
```

Google describe `avoidTolls` como una preferencia: si la alternativa no existe o penaliza fuertemente el viaje, la ruta puede seguir incluyendo el elemento evitado. Por tanto, la respuesta directa a las dos preguntas técnicas críticas es:

**Sí**, Base → A → B → Base se resuelve con **una solicitud** y genera tres `legs`, cada uno con km/min propios. **Dos solicitudes** son necesarias para comparar las dos políticas completas: normal y `avoidTolls=true`. ### Tráfico

`TRAFFIC_UNAWARE` ignora tráfico en vivo y usa red vial y condiciones medias independientes del momento; `TRAFFIC_AWARE` incorpora tráfico actual aplicando optimizaciones para reducir latencia; `TRAFFIC_AWARE_OPTIMAL` realiza una búsqueda más exhaustiva y Google lo equipara al comportamiento utilizado en Google Maps. Tanto `TRAFFIC_AWARE` como `TRAFFIC_AWARE_OPTIMAL` activan el SKU Compute Routes Pro. Con tráfico, `duration` representa ETA con tráfico y `staticDuration` representa una duración sin tráfico actual; Google describe esta última como basada en condiciones históricas. Con `TRAFFIC_UNAWARE`, `duration` y `staticDuration` son equivalentes. `departureTime` puede omitirse para utilizar el momento de la solicitud; para tráfico puede fijarse en el futuro. Cuanto más lejano el momento, menos peso tiene el tráfico en vivo y más peso las condiciones históricas. Para modos no Transit, la documentación actual permite tiempos hasta 365 días hacia adelante y no admite tiempos pasados. En una ruta con varios legs, la respuesta contiene duración de cada leg bajo la preferencia solicitada; por ello una única petición traffic-aware para Base-A-B-Base actualiza los tiempos del recorrido completo, no únicamente A-B. La estrategia correcta es **no consultar tráfico al teclear direcciones, cambiar tarifas propias, abrir el historial ni recalcular combustible**. Solo debe dispararse por una acción explícita y con deduplicación temporal en la sesión. Técnicamente es compatible y económicamente importante porque cada petición con tráfico se cobra como Pro. ## Precios, simulaciones y riesgo de facturación

La lista oficial vigente está en `https://developers.google.com/maps/billing-and-pricing/pricing` y fue actualizada el **11-11-2026 UTC**. Los precios de la tabla son USD por 1.000 eventos y las bandas se acumulan según volumen mensual. | Servicio / SKU | Uso gratuito mensual | Precio inicial después del gratuito | Activador |
|---|---:|---:|---|
| Maps Embed | Ilimitado | $0 | Carga Embed. |
| Compute Routes Essentials | 10.000 | $5 / 1.000 | `computeRoutes` sin funciones Pro/Enterprise y ≤10 intermediates. |
| Compute Routes Pro | 5.000 | $10 / 1.000 | `TRAFFIC_AWARE`, `TRAFFIC_AWARE_OPTIMAL`, 11-25 intermediates, optimización de waypoints u otros modificadores Pro. |
| Compute Routes Enterprise | 1.000 | $15 / 1.000 | Toll calculation, traffic-on-polyline, two-wheel y otras funciones Enterprise. |
| Autocomplete Requests | 10.000 | $2,83 / 1.000 | Solicitudes Autocomplete facturables fuera de tratamiento de sesión gratuito. |
| Autocomplete Session Usage | Ilimitado | $0 | SKU de sesión; el modelo exacto depende de cómo termine la sesión. |
| Geocoding | 10.000 | $5 / 1.000 | Petición explícita a Geocoding API. |
| Place Details Essentials IDs Only | Ilimitado | $0 | Solicitar solo campos ID admitidos. |
| Place Details Essentials | 10.000 | $5 / 1.000 | Solicitar campos que activan Essentials. |
| Place Details Pro | 5.000 | $17 / 1.000 | Solicitar campos Pro. |

Un riesgo concreto es solicitar accidentalmente funciones más caras. Google cobra **un único SKU por petición Routes, correspondiente al nivel más alto activado**. Por ejemplo, tráfico transforma una solicitud que habría sido Essentials en Pro; `extraComputations:["TOLLS"]` activa Enterprise. `Compute Routes` tiene límite estándar de **3.000 QPM**. El máximo de intermediates es 25. El límite operativo se expresa por método/API y proyecto; el SKU económico se decide por las características de cada request. En consecuencia, Essentials y Pro no poseen dos pools independientes de QPM para `computeRoutes`: comparten el método sujeto al límite de Compute Routes. Esto último es una **inferencia directa** de la documentación de cuotas y facturación. Cuando se excede una cuota, Google devuelve errores de cuota y deja de responder normalmente hasta que vuelva a existir capacidad. Las cuotas diarias configuradas manualmente se reinician a **medianoche, hora del Pacífico**. No todas las solicitudes fallidas son gratuitas. Google documenta como facturables respuestas exitosas, `ZERO_RESULTS`, `NOT_FOUND` y ciertos `INVALID_REQUEST`; errores de autenticación, exceso de cuota y `UNKNOWN_ERROR` no se facturan, aunque algunos sí consumen cuota. Por ello un reintento puede generar otro evento facturable si vuelve a ejecutar una operación válida. Los presupuestos y alertas **no detienen el gasto**. Google distingue explícitamente los budget alerts —solo notifican— de los límites de cuota, que sí pueden detener nuevas solicitudes. Google advierte además que existe separación técnica entre métricas de cuota y facturación; recomienda fijar límites algo por debajo del máximo económico deseado. ### Simulación económica

Supuestos utilizados, deliberadamente transparentes:

- **Conservador:** 2 cálculos/MAU; cada cálculo ejecuta 2 Essentials; tráfico en 10% de cálculos, una petición Pro; sin Autocomplete y sin reintentos facturables.
- **Normal:** 5 cálculos/MAU; 2 Essentials/cálculo; tráfico en 30%; 2% adicional de intentos billables; además se modelan 6 Autocomplete Requests facturables por cálculo.
- **Intensivo:** 10 cálculos/MAU; 2 Essentials/cálculo; tráfico en 100%; 5% adicional de intentos billables; 15 Autocomplete Requests por cálculo.

Los cálculos aplican las bandas oficiales vigentes al 11-11-2026. | MAU | Escenario | Essentials | Pro | Autocomplete | Costo mensual aprox. |
|---:|---|---:|---:|---:|---:|
| 100 | Conservador | 400 | 20 | 0 | **$0** |
| 100 | Normal | 1.020 | 153 | 3.000 | **$0** |
| 100 | Intensivo | 2.100 | 1.050 | 15.000 | **$14,15** |
| 500 | Conservador | 2.000 | 100 | 0 | **$0** |
| 500 | Normal | 5.100 | 765 | 15.000 | **$14,15** |
| 500 | Intensivo | 10.500 | 5.250 | 75.000 | **$188,95** |
| 1.000 | Conservador | 4.000 | 200 | 0 | **$0** |
| 1.000 | Normal | 10.200 | 1.530 | 30.000 | **$57,60** |
| 1.000 | Intensivo | 21.000 | 10.500 | 150.000 | **$478,20** |
| 5.000 | Conservador | 20.000 | 1.000 | 0 | **$50,00** |
| 5.000 | Normal | 51.000 | 7.650 | 150.000 | **$599,70** |
| 5.000 | Intensivo | 105.000 | 52.500 | 750.000 | **$2.532,70** |
| 10.000 | Conservador | 40.000 | 2.000 | 0 | **$150,00** |
| 10.000 | Normal | 102.000 | 15.300 | 300.000 | **$1.269,70** |
| 10.000 | Intensivo | 210.000 | 105.000 | 1.500.000 | **$4.317,70** |

El escenario normal demuestra que **Autocomplete puede convertirse en un componente de coste mayor que Routes** si se factura por pulsación/solicitud. En producción debe usarse el modelo de sesión correctamente o postergarse hasta que existan mediciones reales. Google recomienda sesiones para Autocomplete New y su facturación depende del tipo de Place Details utilizado al finalizar. No debe documentarse “garantizado $0”. Google sí permite usar cuotas para establecer techos de eventos diarios, pero advierte que facturación y cuotas son sistemas técnicamente separados. Para mantenerse dentro de un free usage cap Google recomienda dividir el límite gratuito mensual por 31 y redondear hacia abajo; aun así su propia documentación recomienda dejar margen. Para Routes Essentials, 10.000/31 da aproximadamente **322 eventos/día**; para Pro, 5.000/31 ≈ **161/día**. Un límite inferior a esos valores crea un respaldo fuerte, no una garantía matemática contractual de USD 0 por cualquier combinación de SKUs. Los controles mínimos recomendados son: claves separadas Embed/backend; API restrictions estrictas; IP restriction en Routes; nunca exponer clave web-service; desactivar APIs no utilizadas; cuotas diarias reducidas; rate limit por usuario/IP; deduplicación de solicitudes; bloqueo de doble clic; idempotencia lógica; máximo de cálculos por sesión; no hacer retries automáticos ciegos; alertas de cuota; alertas presupuestarias adicionales; y fallback manual cuando el límite de Routes se alcance. Google identifica explícitamente claves restringidas y cuotas como defensas contra abuso y gastos inesperados. ## Direcciones, Chile, peajes y experimentos posteriores

Google recomienda **Place ID por sobre texto o lat/lng** para routing: los Place IDs son inequívocos y pueden representar accesos apropiados; una coordenada puede ajustarse a una calle cercana que no sea el acceso real y una dirección textual debe geocodificarse antes de calcular. Routes admite direcciones directamente y devuelve `geocodingResults` con Place IDs para los waypoints escritos como texto. Para Chile, la arquitectura de menor costo inicial es una **estrategia híbrida progresiva**: permitir texto completo “calle + número + comuna + Chile” y pasarlo a Routes; cuando haya ambigüedad o cuando el producto justifique mejor UX, incorporar Autocomplete restringido a `includedRegionCodes:["cl"]`. `regionCode:"cl"` influye ranking/formato pero no restringe por sí solo; `includedRegionCodes` sí restringe. Google documenta que una dirección textual ambigua puede resolverse de forma distinta a Geocoding y recomienda Place IDs para evitar interpretaciones inesperadas. Esto respalda la necesidad de validaciones para nombres repetidos, comuna equivocada o direcciones incompletas. No existe documentación oficial que permita afirmar cuál será la tasa de acierto específica para parcelas rurales, numeración informal, condominios o localidades chilenas concretas. Esos casos quedan **pendientes de prueba empírica**. Google sí clasifica Chile con buena disponibilidad para Geocoding, Traffic Layer y Driving Directions, pero esa cobertura nacional no demuestra precisión domicilio por domicilio. El protocolo posterior, sin ejecutar nada durante esta investigación, debería preparar un conjunto de prueba de al menos cinco categorías: urbano estándar; calle repetida en comunas distintas; numeración irregular; rural/parcela; dirección intencionalmente incompleta. Para cada caso deberán compararse posteriormente, con autorización de gasto: texto directo a Routes, Place ID de Autocomplete y Geocoding explícito. Registrar únicamente la calidad observada, sin convertir el experimento en un benchmark público salvo cumplir la cláusula contractual de benchmarking. Google exige que una publicación de pruebas comparativas incluya información suficiente para reproducirlas. ### Peajes/TAG

`avoidTolls` sirve para buscar una ruta que prefiera evitar peajes, pero no constituye garantía de ruta libre de peaje. Google tiene una función separada para calcular tarifas de peaje mediante `extraComputations:["TOLLS"]`; esta función activa Compute Routes Enterprise. Google indica además que los precios estimados aplican a vehículos no comerciales y pueden diferir para vehículos comerciales. La lista oficial de cobertura de peajes incluye Argentina, Australia, Brasil, Indonesia, India, Japón, México y estados de EE.UU.; **Chile no aparece**. La página fue actualizada el **25 de octubre de 2026**. En consecuencia, no existe respaldo oficial para prometer importes TAG/peajes de Chile a través de Routes. La solución segura es separar tres conceptos en la UI: “Ruta Google habitual”, “Ruta Google intentando evitar peajes” y “Peajes/TAG ingresados por el usuario”. Nunca etiquetar un peaje manual como “precio Google”. Si el usuario asigna un importe propio a una ruta, ese importe debe tratarse como dato propio/manual del usuario, no como estimación oficial de Maps. La presencia de `avoidTolls` tampoco debe traducirse automáticamente a “$0 en peajes”. Para vehículos de carga, `travelMode:"TRUCK"` no es una opción viable en Chile en noviembre de 2026: Large Vehicle Routing solo está disponible en los 48 estados contiguos de EE.UU. y Japón. Google además advierte incluso en los países admitidos que una ruta de camión no garantiza cumplimiento de todas las restricciones físicas o legales. ## Almacenamiento, exportación y cumplimiento contractual

Los Terms of Service actuales están en `https://cloud.google.com/maps-platform/terms` y los Service Specific Terms en `https://cloud.google.com/maps-platform/terms/maps-service-terms`. El primero contiene las restricciones generales; el segundo define excepciones particulares. La regla general de la sección **3.2.3(a)** prohíbe exportar, extraer, almacenar, redistribuir o rehostear Google Maps Content fuera de los servicios, incluyendo direcciones, geocodes y resultados de routing; la sección **3.2.3(b)** prohíbe caching excepto cuando exista autorización expresa; y la **3.2.3(c)** prohíbe crear contenido basado en Google Maps Content. Para Routes, la excepción actual específica es estrecha: **latitud/longitud puede cachearse hasta 30 días**. Los Google IDs que la documentación permite cachear, como Place IDs, pueden conservarse conforme a sus reglas. No aparece una excepción actual equivalente que autorice almacenar indefinidamente `distanceMeters`, `duration`, `staticDuration`, polylines o información de tráfico. Esto es relevante porque una versión archivada anterior de los Service Specific Terms contenía excepciones de caching más amplias para ciertos campos en algunos servicios. No debe asumirse que una excepción histórica sigue vigente: el texto actual de Routes 19.3 solo menciona lat/lng. Clasificación práctica:

| Dato | Tratamiento recomendado |
|---|---|
| Dirección que el usuario escribió originalmente | **Dato propio del usuario**; puede almacenarse sujeto a las obligaciones generales de privacidad de la app. No confundirla con una dirección enriquecida/copied desde Google. |
| Place ID | **Almacenamiento permitido** según la excepción de Google IDs. |
| Coordenadas obtenidas de Routes | **Máximo 30 días**. |
| Polyline de Routes | **No hay permiso expreso de almacenamiento permanente** en los términos Routes actuales. |
| `distanceMeters` | **No almacenar permanentemente sin interpretación jurídica/licencia adicional**. |
| `duration` / tráfico | **Misma cautela**; no existe excepción expresa actual para conservación permanente. |
| Odómetro ingresado por usuario | Dato propio; no procede de Google Maps Content. |
| Litros/consumo ingresados por usuario | Dato propio. |
| Peaje ingresado manualmente | Dato propio. |
| Precio final decidido/confirmado por el transportista | Comercialmente es dato propio, pero si fue generado automáticamente desde Maps existe la cuestión de “derived content” descrita abajo. |

### Precio final del flete

**Hecho confirmado:** Google prohíbe crear contenido basado en Google Maps Content. **Hecho confirmado:** el contrato no contiene una cláusula específica que diga “un precio de flete calculado con una distancia de Routes puede almacenarse y redistribuirse”. **Interpretación prudente:** no puede afirmarse jurídicamente que almacenar/compartir indefinidamente ese precio sea automáticamente válido. El problema no es el concepto “precio” sino que el precio fue generado usando Google Maps Content como entrada. La prohibición de derived content es amplia y sus ejemplos son no exhaustivos. Por ello, **la respuesta a “¿podemos almacenar y compartir el precio final?” es: no está suficientemente claro bajo el contrato estándar como para cerrarlo como permitido**. Debe consultarse asesoría jurídica o solicitarse confirmación/licencia de Google. Google mismo indica que su soporte técnico no da asesoría legal y recomienda consultar a asesor legal o Sales cuando el uso necesita una interpretación o licencia personalizada. La misma respuesta aplica a **guardar los km estimados de Google en historial o cotizaciones**: el texto actual no concede un permiso expreso para almacenamiento permanente de `distanceMeters`; por tanto no debería diseñarse la base de datos asumiendo que es legal conservarlos indefinidamente. Un PDF o un mensaje de WhatsApp no cambia la naturaleza contractual del dato. Exportar o redistribuir Google Maps Content fuera del servicio es precisamente una de las conductas restringidas por 3.2.3(a); por ello no debe exportarse una polyline, coordenadas, datos de tráfico o km Google como si fueran datos propios hasta cerrar jurídicamente el alcance permitido. Para estadísticas o calibración existe aún mayor riesgo: Google prohíbe crear contenido a partir de Google Maps Content y menciona expresamente que ese contenido no puede usarse para mejorar modelos de machine learning o AI. Aunque una regla de calibración simple no sea necesariamente ML, no existe una autorización expresa para conservar masivamente distancias/duraciones con ese objetivo. ## Arquitecturas, controles, decisiones cerrables y preguntas abiertas

### Comparación

| Arquitectura | Evaluación |
|---|---|
| **A. Embed + Routes Essentials + Pro bajo demanda** | **Recomendada funcionalmente.** Buen equilibrio UX/coste: cálculo base barato, tráfico solo cuando se solicita. Riesgo contractual de persistencia sigue presente. |
| **B. Embed + Routes sin tráfico** | Más barata y simple. Todos los `computeRoutes` pueden mantenerse en Essentials si no se activa otra característica Pro/Enterprise. Pierde ETA actual, pero es adecuada para cotización preliminar. |
| **C. Embed + Routes Essentials usando texto directo y sin Places inicialmente** | **La opción oficial Google de menor coste total que cumple el núcleo del producto.** Routes geocodifica internamente los address waypoints, evitando una llamada Geocoding adicional. Sacrifica UX frente a Autocomplete y requiere validar ambigüedades. |

No conviene usar Compute Route Matrix: el problema es una secuencia ordenada de paradas y se necesitan legs. `computeRoutes` representa exactamente ese modelo y cobra por solicitud, mientras Matrix está orientado a combinaciones origen×destino y cobra por elemento. ### Configuración inicial concreta

La configuración inicial recomendada es **C evolucionando hacia A**: Maps Embed + dos `computeRoutes` Essentials por cálculo + input textual chileno + `regionCode:"CL"` cuando corresponda + tráfico deshabilitado por defecto. Añadir Pro solo cuando el usuario pulsa “Actualizar tráfico”. No activar Toll Calculation, TRUCK, traffic-aware polyline, waypoint optimization ni APIs no utilizadas. Autocomplete debería ser una mejora posterior, no un prerrequisito de lanzamiento. Si se incorpora, usar Autocomplete New, restringir a Chile y usar session tokens correctamente para evitar facturación innecesaria. ### Decisiones que pueden cerrarse ahora

Se puede cerrar técnicamente que Base-A-B-Base cabe en una petición; que los tres tramos se obtienen como legs; que la comparación con/sin peajes requiere dos peticiones; que la ruta evitando peajes no garantiza $0; que tráfico debe ser bajo demanda; que Chile no tiene cobertura oficial de precios de peaje; que `TRUCK` no está disponible en Chile; que Maps Embed es gratuito pero requiere billing; y que el fallback manual es necesario tanto por coste como por cuota. También puede cerrarse que **budget alerts no son un control financiero duro** y que deben configurarse cuotas diarias reducidas. Google describe la cuota como el mecanismo que detiene nuevas solicitudes una vez alcanzado el límite. ### Preguntas abiertas

Permanecen abiertas cuatro cuestiones. La primera es la **interpretación contractual de conservar o exportar el precio final derivado de una distancia Google**. La segunda es si Google aceptaría expresamente persistir `distanceMeters`/duraciones en cotizaciones comerciales bajo una licencia o interpretación específica. La tercera es la precisión real de direcciones chilenas difíciles —rurales, parcelas, numeración informal—, que solo puede comprobarse mediante pruebas autorizadas. La cuarta es cuánto tráfico real consumirá Autocomplete y Routes una vez que exista comportamiento de usuarios, dato imprescindible para fijar cuotas sin inutilizar la app. ## Pruebas futuras con autorización

Cuando se autorice ejecutar llamadas, el primer experimento debe ejecutarse en un proyecto aislado y con cuotas diarias muy inferiores a los free caps. Google recomienda usar cuotas como backstop económico y recuerda que las métricas de billing pueden retrasarse respecto de la actividad. El protocolo debería comprobar: resolución de 30-50 direcciones chilenas representativas; igualdad práctica entre ruta visual Embed y ruta Routes; Base-A-B-Base con regreso; comportamiento real de `avoidTolls` en autopistas urbanas; `routes.legs` con y sin tráfico; diferencia entre `TRAFFIC_AWARE` y `TRAFFIC_AWARE_OPTIMAL`; retorno de rutas cuando una dirección no existe; comportamiento al alcanzar cuota; y facturación real de cada variante observada en Cloud Billing. Ninguna de estas pruebas fue ejecutada durante esta investigación.

Antes de probar Autocomplete deben definirse session tokens y fields mínimos; antes de probar tráfico deben eliminarse cualquier `extraComputations` accidental y fields de traffic-on-polyline, porque estos últimos pueden elevar la petición a Enterprise. ## Conclusiones para incorporar al proyecto y a los issues #9, #15 y #19

**Issue #9 — rutas y UX:** documentar que el cálculo canónico proviene de Routes API, no de Maps Embed; Base-A-B-Base usa una solicitud; cada stopover genera un leg; comparar normal/evitar peajes usa dos peticiones; `avoidTolls` no garantiza ausencia de peajes; el mapa Embed es visual y puede no coincidir exactamente con la ruta computada. **Issue #15 — costes y tráfico:** documentar Maps Embed como gratuito e ilimitado pero con billing obligatorio; Routes Essentials: 10.000 eventos gratuitos/mes; Pro: 5.000; Enterprise: 1.000; tráfico `TRAFFIC_AWARE`/`OPTIMAL` es Pro; traffic-on-polyline y toll calculation son Enterprise. Establecer tráfico exclusivamente por botón, cuotas diarias conservadoras, claves restringidas, rate limits internos, sin retries ciegos y fallback manual. No documentar “garantizado $0”. **Issue #19 — persistencia y legal:** documentar Place IDs como persistibles; coordenadas Routes solo hasta 30 días; no almacenar permanentemente polylines, `distanceMeters`, `duration` o tráfico hasta resolver interpretación contractual; no incluir km Google persistentes en PDFs/WhatsApp como supuesto autorizado; mantener separados los datos introducidos por el transportista —odómetro, combustible, peajes manuales— de Google Maps Content. La recomendación técnica para el MVP es **Maps Embed + Routes Essentials sin tráfico por defecto, dos peticiones por cálculo para normal/avoidTolls, texto directo como dirección inicialmente y Pro únicamente al pulsar tráfico**. Es la arquitectura con menor exposición económica dentro de Google que mantiene el núcleo funcional. La recomendación contractual es no diseñar el historial permanente sobre resultados de Routes hasta cerrar con asesoría jurídica o Google el alcance de las cláusulas 3.2.3 y 19.3. En especial, **no puede cerrarse hoy como hecho que los km Google o un precio calculado automáticamente desde ellos puedan conservarse y redistribuirse indefinidamente**. La recomendación para Chile es tratar el cálculo de peajes como **dato manual del transportista**: Google puede intentar evitar peajes, pero Chile no figura en la cobertura oficial de precios de tolls, y la función no debe utilizarse como fuente de tarifas TAG chilenas.
