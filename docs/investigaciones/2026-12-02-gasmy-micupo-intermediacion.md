> **Archivo documental de Deep Research — 02-12-2026.** Refs: #36, #43, PR #69. Copia textual del informe disponible, conservando sus fechas, niveles de evidencia y limitaciones. Se retiraron únicamente marcadores de citas/medios propios del chat y espacios finales; los enlaces públicos escritos en el original se conservan. Cuando una cita exportada no trae URL, la fuente exacta queda pendiente de recuperación desde el informe original; no se inventan referencias. No es una nueva verificación ni una autorización de implementación. Consultar [el índice y los pendientes](README.md).

> **Actualización del proyecto:** el apartado sobre PR #67 refleja una limitación de acceso de la investigación original. A1 cuenta con dos builds originales y pruebas emuladas según los informes privados, pero no está aceptada; la corrección `9a0d505` permanece pendiente de cotejo independiente. El propietario decidió validar comercialmente mediante lanzamiento gratuito, sin entrevistas previas; las entrevistas y experimentos del informe son propuestas, no compromisos.

# Investigación profunda: Gasmy, MiCupo y oportunidades de intermediación de fletes en Chile

**Fecha de referencia: 2 de diciembre de 2026.** La investigación distingue cuatro niveles de certeza: **comprobado** = respaldado directamente por una fuente pública; **declarado** = afirmación de la propia empresa, no auditada independientemente; **estimación/inferencia** = conclusión razonada a partir de evidencia parcial; **desconocido** = no existe evidencia pública suficiente.

## Síntesis ejecutiva

Gasmy es hoy el referente más cercano al problema que están resolviendo, pero no porque haya construido un motor económico más sofisticado. Su ventaja visible está en **automatizar la captura de datos que normalmente el conductor debe ingresar**: GPS en segundo plano, detección de TAG, inicio de viajes por Bluetooth, precios de combustible, escaneo de boletas y sincronización. Su política de privacidad confirma Firebase Authentication, Cloud Firestore, Firebase Analytics, Mapbox y acceso a GPS/Bluetooth; la versión 2.9.6 agregó identificación del vehículo mediante patente, corrección manual de combustible/rendimiento y gestión de documentos.

Gasmy nació como producto para conductores y está girando comercialmente hacia flotas. En septiembre de 2026 sus fundadores declaraban más de 30.000 descargas, bootstrapping, dos clientes empresariales y captación B2B mediante web, redes sociales y venta en terreno. El sitio actual ya está claramente orientado a gestión de flotas, con prueba gratuita, rastreo en vivo, TAG, gastos, OCR, alertas, roles y propuesta comercial a medida.

MiCupo es un negocio distinto. Su sociedad, MICUPO SOFTWARE Y SERVICIOS SpA, fue constituida en febrero de 2026 por Sebastián Munizaga Villalón y José Miguel Testor Sepúlveda; opera como plataforma de carpooling, encargos y pagos, cobrando normalmente 17,5% IVA incluido y 10% en determinadas rutas universitarias. No encontré evidencia pública que vincule societariamente a MiCupo con Gasmy ni evidencia verificable de una estrategia Gasmy→MiCupo.

Para el proyecto del usuario, la principal conclusión es que **no conviene intentar alcanzar a Gasmy función por función antes de validar el marketplace**. El repositorio ya tiene algo que Gasmy no expone públicamente con el mismo nivel de formalización: un motor determinístico que separa desembolsos, costo económico completo, margen, redondeos, procedencia de datos y modalidades simplificada/detallada. A la vez, el propio proyecto ha decidido explícitamente validar primero la calculadora gratuita y posponer pagos, IA y marketplace. PR #34 sigue abierto y no autoriza despliegue, facturación ni integración; PR #69 es documental y tampoco autoriza implementación.

La oportunidad más defendible no parece ser “otro Gasmy”, sino **usar el cálculo de costos como infraestructura de confianza para formar precios y luego capturar demanda de fletes**. En vez de partir por un marketplace puramente abierto, el modelo inicial más adecuado sería una **intermediación gestionada y muy acotada geográficamente/por tipo de servicio**, con transportistas preseleccionados, precio sugerido individualizado por costos, libertad de aceptación, y foco explícito en viajes de retorno/capacidad ociosa. Esto ataca simultáneamente los problemas de liquidez, confianza y rentabilidad del transportista sin necesitar desde el día uno el volumen de Uber Freight o uShip.

## Gasmy: producto, tecnología y capacidad real

### Qué está comprobado técnicamente

Gasmy solicita ubicación precisa y “siempre” para detectar pórticos y registrar viajes aun cuando la aplicación no esté abierta. También accede a dispositivos Bluetooth emparejados para detectar la conexión al audio del vehículo e iniciar automáticamente el seguimiento. Su backend público identificable incluye Firebase Authentication para identidad, Cloud Firestore para sincronización y Firebase Analytics; Mapbox se utiliza para mapas y navegación, y la política menciona Google Maps Platform como complemento “si aplica”.

El inicio automático por Bluetooth no requiere que el automóvil entregue telemetría: la señal relevante es que el teléfono se conecte o desconecte de un dispositivo conocido. Esto explica por qué el sistema puede funcionar incluso en vehículos antiguos. La versión 2.4.0 incorporó soporte para varios dispositivos Bluetooth, mejoras de precisión GPS y correcciones de viajes que se reactivaban indebidamente al reconectar el Bluetooth.

El uso continuo de GPS tiene un costo energético real. Android documenta que mayor precisión, mayor frecuencia y menor latencia incrementan el consumo, y que la ubicación de alta precisión sostenida puede producir gasto significativo de batería; recomienda baja frecuencia, batching, geofencing o precisión equilibrada siempre que el caso de uso lo permita. Google Play además restringe el permiso de ubicación en segundo plano a funciones centrales y claramente comunicadas al usuario.

Apple advierte directamente en la ficha de Gasmy que la aplicación puede utilizar ubicación cuando no está abierta y que esto puede reducir la duración de la batería. Esto no demuestra que Gasmy tenga un consumo anormal, pero sí confirma el trade-off inherente a su diseño.

### Identificación por patente y datos vehiculares

Gasmy 2.9.6 permite ingresar una patente chilena y autocompletar datos del vehículo; el usuario puede corregir combustible y rendimiento. Esa funcionalidad está comprobada. **El proveedor que transforma patente→vehículo no está identificado públicamente** en su política, términos, ficha de tienda o material comercial revisado.

Para rendimiento nominal existe una fuente pública chilena independiente: Consumo Vehicular utiliza datos entregados por el Centro de Control y Certificación Vehicular, 3CV, provenientes del proceso oficial de homologación. Publica rendimiento ciudad, carretera y mixto para vehículos homologados; los valores son de laboratorio y el propio sitio advierte que el rendimiento efectivo depende de conducción, mantenimiento, condiciones ambientales y geografía.

Desde octubre de 2025 el reglamento chileno establece el procedimiento WLTP para los valores oficiales de rendimiento y emisiones aplicables a los vehículos cubiertos por el etiquetado. Esto hace que 3CV/Consumo Vehicular sea una buena **fuente de referencia inicial**, pero no sustituya el rendimiento real medido del vehículo del usuario.

Para el proyecto, la estrategia técnicamente más robusta sería: patente o selección manual → ficha nominal si existe → rendimiento editable → posteriormente aprendizaje a partir de recargas/viajes. No conviene tratar un dato de homologación como “consumo real”.

### Combustible geolocalizado

Gasmy declara utilizar precios de combustibles y su propia página de precios atribuye esos datos a estaciones reportadas a la CNE. Independientemente de Gasmy, la Comisión Nacional de Energía ofrece un API oficial de combustibles, con acceso gratuito mediante registro y token, y datos de precios de estaciones.

La propia aplicación oficial Bencina en Línea de la CNE ofrece información georreferenciada de estaciones y precios en todo Chile y combina esos datos con rendimiento vehicular de Consumo Vehicular. Eso demuestra que existe una vía oficial de bajo costo para construir una funcionalidad equivalente sin comprar una base privada de precios.

Para una calculadora de fletes, no es necesario seleccionar automáticamente “la estación exacta donde el usuario cargará”. Una alternativa económicamente más simple es ofrecer precio local/regional sugerido, mostrar fecha y fuente y permitir siempre edición manual.

### TAG, pórticos y tarifas

Gasmy afirma mantener un dataset de tarifas oficiales de concesionarias, incluidas ventanas de hora punta y saturación, y sostiene que calcula el valor correspondiente a la hora de paso. Además declara cobertura de peajes y TAG de las principales rutas entre Arica y Puerto Montt. Estas son afirmaciones comerciales de Gasmy, no una auditoría independiente de cobertura.

La Dirección General de Concesiones del MOP publica los valores oficiales de peajes y pórticos para 2026, separados por rutas urbanas, Ruta 5 Norte/Sur y rutas transversales, incluyendo documentos por concesión y categoría vehicular.

Por tanto, la dificultad no es obtener tarifas aisladas sino **construir y mantener un catálogo normalizado**: coordenadas exactas del pórtico, sentido, concesión, categoría, calendario, horario normal/punta/saturación, vigencia y casos sin TAG. No encontré una API oficial única del MOP que entregue actualmente todo ese conjunto ya normalizado.

Gasmy declaró que su detección de TAG se basa en un algoritmo propio construido manualmente. Técnicamente, una alternativa es mucho menos misteriosa: catálogo georreferenciado de pórticos + trayectoria GPS + dirección de desplazamiento + tolerancia espacial/temporal + deduplicación. El desafío competitivo está en mantener los datos correctos y reducir falsos positivos, no en una tecnología inaccesible.

### OCR, voz y gastos

Gasmy permite fotografiar una boleta para registrar gastos; material periodístico basado en entrevistas con sus fundadores también describe ingreso por voz y escaneo de comprobantes. No se identifica públicamente qué proveedor de OCR o reconocimiento de voz usa.

Para OCR no existe necesidad técnica de contratar un servicio cloud al inicio. Google ML Kit ofrece reconocimiento de texto on-device sin costo y con funcionamiento offline en Android/iOS. Eso reduce costos, latencia y exposición de fotografías a terceros.

Para el producto del usuario, OCR debería entrar después de validar que “registrar gastos reales” aumenta recurrencia. La fotografía de una boleta agrega bastante complejidad secundaria: clasificación del gasto, IVA, duplicados, comprobantes borrosos, monto total versus combustible/litros, privacidad y correcciones.

### Modo Chofer y rentabilidad

Gasmy publicita análisis de rentabilidad para conductores y su origen está directamente relacionado con la experiencia de Bastián Jeldres conduciendo para Uber y tratando de conocer la utilidad real después de gastos.

Sin embargo, **no encontré públicamente la fórmula exacta del “Modo Chofer”**, su tratamiento de depreciación, costos fijos, remuneración por tiempo, impuestos o margen. Por ello no corresponde afirmar que su modelo económico sea equivalente o superior al motor del proyecto.

La versión 2.9.2 sí hace una estimación de combustible por segmentos —ralentí, ciudad y carretera—, lo que apunta a mayor sofisticación en consumo por tipo de conducción.

### Precisión, fallas y limitaciones

Los propios términos de Gasmy reconocen que combustible y peajes son estimaciones; que el consumo real cambia con tráfico, conducción y estado del vehículo; y que no garantiza que rutas, pórticos ni precios estén libres de errores.

Apple mostraba una valoración alta, alrededor de 4,8/5 con unas pocas decenas de evaluaciones en Chile en las capturas revisadas, pero la muestra es demasiado pequeña para inferir calidad estadística. Versiones recientes contienen además varias correcciones de cierres inesperados, permisos, compras, GPS y reactivación de viajes, evidencia normal de un producto todavía evolucionando.

No encontré un benchmark independiente que mida error de distancia, falsos positivos/negativos de TAG o diferencia entre costo estimado y costo real. Cualquier comparación de precisión contra el proyecto debe, por tanto, hacerse mediante pruebas de campo propias, no por marketing.

### Gratis, PRO y B2B

En iOS aparecen compras “plan aguja mensual” por CLP 990 y anual por CLP 9.990. La aplicación ha ofrecido una versión gratuita para particulares y funciones automáticas como Bluetooth se han promocionado como parte de Pro.

El centro de gravedad comercial actual es B2B. La web ofrece 30 días de prueba del dashboard y después una propuesta a medida, con rastreo, reportes, TAG, combustible, OCR, alertas, roles y GPS dedicado opcional.

Esto es relevante estratégicamente: Gasmy parece estar intentando que el usuario individual gratuito o barato genere adopción y datos, mientras la monetización fuerte migra a flotas. Esa interpretación coincide con declaraciones explícitas de sus fundadores sobre hacer gratuita la aplicación para personas en el largo plazo y sostener el negocio con otras líneas de ingreso.

### Matriz tecnológica y alternativas

| Función | Gasmy / evidencia pública | Alternativa apropiada para el proyecto | Costo/limitación principal |
|---|---|---|---|
| Mapas móviles | Mapbox.  | Mapbox SDK o mantener proveedor decidido tras benchmark | Mapbox: hasta 25.000 MAU móviles gratis; luego USD 4/1.000 en siguiente tramo.  |
| Cálculo de rutas | Mapbox en Gasmy; detalle exacto no público | Mapbox Directions, Google Routes u otro proveedor detrás de interfaz propia | Mapbox Directions: 100.000 solicitudes/mes gratis; siguiente tramo USD 2/1.000.  |
| Navegación turn-by-turn | Mapbox disponible | No necesaria para captar usuarios inicialmente; abrir Waze/Maps es más barato | Nav SDK cobra por MAU + viaje; solo 100 MAU y 1.000 viajes incluidos en el tramo gratuito metered.  |
| Combustible | CNE según evidencia pública | API oficial CNE | Acceso completo declarado gratuito; requiere registro/token y revisar condiciones de reutilización.  |
| Rendimiento nominal | Proveedor Gasmy desconocido | 3CV/Consumo Vehicular + edición del usuario | Oficial pero referencial, principalmente vehículos homologados; no es consumo real.  |
| Patente→vehículo | Existe en Gasmy 2.9.6; proveedor desconocido | Inicialmente selección/manual; evaluar API comercial solo después de medir abandono | No se identificó API pública oficial equivalente.  |
| TAG | Dataset/algoritmo propio declarado | DGC MOP + catálogo normalizado propio + GPS | Datos oficiales existen, pero mantenimiento y normalización son trabajo recurrente.  |
| OCR boletas | Funcionalidad comprobada; proveedor desconocido | ML Kit on-device | SDK gratuito; calidad depende de imagen y debe existir revisión humana.  |
| GPS segundo plano | Sí | Foreground service Android solo durante viaje explícito | Aumenta batería y complejidad de permisos/políticas.  |
| Auto-inicio Bluetooth | Sí | Etapa posterior | Conveniente, pero provoca estados límite reconexión/desconexión y requiere app móvil.  |
| Voz | Declarada en entrevistas | Speech-to-text nativo o entrada manual | Beneficio de UX todavía no validado en el proyecto.  |
| Firebase | Auth, Firestore y Analytics | El proyecto ya plantea Supabase; no hay razón suficiente para migrar solo por paridad | Migrar agrega riesgo sin demostrar valor de usuario.  |

Mapbox merece una observación: un mapa visual puede resultar barato en fases tempranas, pero un producto que convierta a miles de conductores en usuarios intensivos de navegación genera varias líneas de facturación. Mapbox cobra Maps SDK y Navigation SDK separadamente en determinados escenarios; por eso sería un error extrapolar “100.000 rutas gratis” a “todo Mapbox es gratis”.

## Gasmy y MiCupo como negocios

### Gasmy: propiedad, historia y monetización

Gasmy fue fundada por Bastián Jeldres y Rafaela Casas, estudiantes de Ingeniería en Negocios y Tecnología de la Universidad Adolfo Ibáñez. La idea surgió a comienzos de 2025 a partir del problema de Jeldres al conducir para Uber sin conocer su rentabilidad neta.

La entidad que figura como vendedor de la aplicación es GASMY SpA. Las fuentes públicas revisadas permiten identificar fundadores y sociedad operadora, pero **no permiten reconstruir con certeza el cap table actual de GASMY SpA**, por lo que no es correcto asumir porcentajes de propiedad.

En septiembre de 2026 sus fundadores reportaban más de 30.000 descargas en Chile. Una fuente secundaria que replica estadísticas de Google Play situó Android por encima de 32.000 instalaciones en noviembre, pero este tipo de panel no debe confundirse con un dato oficial de Google ni con usuarios activos mensuales.

No se encontraron cifras verificables de DAU, MAU, retención, churn, ARR o facturación. Por tanto, “30.000 descargas” no permite estimar por sí solo tamaño económico.

Las fuentes de ingreso visibles son dos: suscripciones in-app de particulares y ventas B2B de gestión de flotas. Los fundadores declararon que el foco comercial ya estaba pasando hacia empresas y que querían eventualmente mantener gratis el producto para personas, lo que sugiere un modelo freemium/consumer-acquisition + B2B, aunque todavía no existen cifras públicas que permitan saber cuál línea domina ingresos.

Su estrategia de captación observada combina boca a boca/comunidad —entrevistados mencionan una comunidad de WhatsApp de más de 200 usuarios frecuentes—, App Stores, contenido/redes, formulario web y prospección B2B directa.

La fidelización está incorporada en la mecánica del producto: historial, costos mensuales, viajes automáticos, gastos, vehículos y, en empresas, datos de flota. Cuanto más histórico acumula el conductor, mayor es el costo de abandonar la herramienta. Esto último es una **inferencia de producto**, no una métrica de retención publicada.

### MiCupo: sociedad y funcionamiento

MICUPO SOFTWARE Y SERVICIOS SpA fue constituida el 27 de febrero de 2026 por Sebastián Munizaga Villalón y José Miguel Testor Sepúlveda. El extracto societario contempla explícitamente plataformas de viajes compartidos, marketplace, procesamiento de pagos, comisiones, suscripciones, datos e inteligencia artificial. Al constituirse, cada fundador suscribió 250.000 acciones ordinarias; otras 500.000 acciones permanecían pendientes de suscripción según el extracto.

MiCupo se presenta como plataforma de viajes compartidos y encargos, no como taxi. Para publicar viajes, los conductores deben entregar identificación, licencia, antecedentes y datos/fotografías del vehículo; el sello “Conductor Verificado” añade hoja de vida del conductor y certificado de anotaciones vigentes. La plataforma afirma realizar revisión manual en 24–48 horas.

El conductor define el precio por asiento en función de gastos reales. MiCupo descuenta 17,5% IVA incluido, o 10% en rutas universitarias verificadas, y declara transferir el saldo en hasta 72 horas hábiles después del cierre satisfactorio. Los pagos se procesan mediante tarjetas vía MercadoPago o transferencia; el pago directo en efectivo está prohibido.

La plataforma limita a tres viajes interurbanos diarios por conductor y declara que lo hace para preservar la naturaleza de gastos compartidos y evitar profesionalizar la actividad. Esto es muy diferente de un marketplace de fletes comerciales donde el transportista precisamente actúa profesionalmente.

MiCupo también permite encargos. Su esquema documentado incluye límites de tamaño, bienes prohibidos y retención de fondos cuando existe un incidente correctamente registrado; la protección desaparece o disminuye cuando el envío no fue declarado dentro de la plataforma. La protección de pasajeros deriva principalmente del SOAP del vehículo; no encontré evidencia de una póliza adicional propia de MiCupo que asegure el valor comercial de la carga.

### ¿Existe relación Gasmy–MiCupo?

**No encontré evidencia pública verificable de propiedad común, integración, acuerdo comercial, enlaces cruzados o campaña de conversión Gasmy→MiCupo al 2 de diciembre de 2026.** Los fundadores identificados son distintos y las entidades societarias son distintas.

Eso no demuestra que nunca hayan conversado ni que no exista una relación privada; significa únicamente que **no se puede sostener como hecho** con las fuentes disponibles.

## Intermediación de fletes: mercado, modelos y competencia

El problema estructural más atractivo es la capacidad ociosa. Documentos públicos sobre logística chilena describen el retorno de camiones, especialmente desde regiones del norte, como un problema relevante del sector y muestran un mercado altamente fragmentado con gran participación de vehículos y empresas pequeñas. Eso favorece un producto que monetice trayectos que ya iban a realizarse.

### Competidores chilenos observados

**Carga.cl** funciona como marketplace que conecta generadores de carga con transportistas y permite negociación directa. Se promociona como gratuito/sin comisión para determinados usos; sus afirmaciones sobre aumentos de ingresos son claims propios y no deben considerarse resultados independientes.

**TotalCarga** utiliza un modelo cercano a subasta: el cliente publica una necesidad y transportistas presentan ofertas, pudiendo competir por precio, reputación e historial.

**Kargu** se posiciona como marketplace de cargas, transportistas verificados y viajes de retorno. Las cifras de transportistas/cargas que publica son autocontenidas y no pude verificarlas independientemente.

**FEX** se acerca más a intermediación gestionada/on-demand: vehículos determinados, solicitud desde aplicación, rastreo GPS, pagos electrónicos y carga asegurada, particularmente en Santiago.

**QAPAQ** incorpora ofertas, remates y cargas de retorno. Declara verificar documentación de los transportistas; el pago principal se realiza directamente entre oferente y transportista y la plataforma cobra una comisión por su servicio.

**RutaLlena** está diseñada alrededor de capacidad de retorno. Sus términos públicos describen una comisión de 15% con tope, pagos electrónicos y liberación después de confirmación de entrega; jurídicamente se posiciona como intermediario tecnológico y deja el contrato de transporte entre cliente y transportista.

### Referentes internacionales

**uShip** representa el marketplace abierto/subasta: el cliente publica un envío y transportistas independientes compiten mediante ofertas; perfiles, historial y reputación reducen asimetría de información. También ofrece pagos protegidos y opciones de protección/seguro dependiendo del servicio.

**Uber Freight** se acerca a intermediación gestionada y asignación algorítmica. Opera como broker de carga, presenta precios o cargas de forma digital, permite reservar y utiliza pricing dinámico/algoritmos para casar oferta y demanda.

**Frete.com/Fretebras** es especialmente relevante para Latinoamérica: combina marketplace de cargas, matching, negociación digital, riesgo/crédito y herramientas orientadas a que el camionero encuentre carga y evite retornar vacío. Sus cifras de actividad son declaraciones corporativas y deben tratarse como tales.

**sennder** utiliza una red digital de transportistas en Europa para spot freight y contratos, con fuerte énfasis en utilización de activos y reducción de kilómetros vacíos.

### Comparación de modelos

| Modelo | Ventaja | Problema principal | Adecuación inicial |
|---|---|---|---|
| Marketplace abierto | Escala con poco trabajo operacional | “Huevo y gallina”; mala liquidez local; guerra de precios | **Media-baja** al inicio |
| Subasta | Descubre precio de mercado rápidamente | Incentiva ofertas demasiado bajas y selección adversa | **Media**, solo con piso económico informativo |
| Intermediación gestionada | Controla calidad, respuesta y confianza | Operación humana y costo mayor | **Alta para validar** |
| Asignación automática | Excelente UX cuando hay densidad | Necesita mucha oferta simultánea y datos históricos | **Baja inicialmente** |
| Precio sugerido por costos | Protege margen y diferencia el producto | Requiere datos confiables y debe evitar convertirse en precio impuesto | **Muy alta** |
| Backhaul/capacidad ociosa | Incrementalmente rentable y fácil de explicar | Requiere conocer ruta futura y flexibilidad de horario | **Muy alta** |
| Híbrido gestionado→automático | Aprende antes de automatizar | Menos “escalable” durante primeras etapas | **La mejor trayectoria** |

Una subasta pura puede producir liquidez a costa de rentabilidad: el transportista con necesidad urgente de llenar un retorno puede ofertar por debajo de su costo económico. La ventaja específica del proyecto es poder mostrar, antes de ofertar, algo como **“tu desembolso incremental”, “tu costo económico”, “tu utilidad estimada a este precio”**. Esa información es más útil que un único “precio mínimo”.

### Confianza, seguro y responsabilidad

En un marketplace comercial de fletes deberían verificarse como mínimo identidad, licencia, vehículo, permiso de circulación, revisión técnica, SOAP y, según carga/servicio, documentación tributaria y seguros pertinentes. Algunos competidores ya utilizan documentación, reputación y seguimiento GPS como capas de confianza.

No conviene asumir que el SOAP cubre mercadería: su finalidad es lesiones corporales derivadas de accidentes, no reemplazar un seguro de carga. El futuro marketplace debería decidir explícitamente si solo verifica pólizas del transportista, ofrece cobertura complementaria o incorpora seguro por servicio; cada alternativa cambia comisión, responsabilidad y operación.

El esquema de pagos también modifica el riesgo jurídico. Si la plataforma solo presenta partes y ellas pagan directamente, el producto es más simple pero pierde capacidad de garantizar cobro. Si la plataforma cobra, retiene y libera dinero, adquiere obligaciones operacionales, de conciliación, fraude, contracargos y potencialmente regulatorias adicionales. RutaLlena y MiCupo muestran dos ejemplos de plataformas que intervienen en la recaudación/liberación.

### Cómo fijar precios sin destruir rentabilidad ni crear riesgo competitivo

La FNE reconoce que herramientas digitales pueden influir precios mediante recomendaciones algorítmicas y que restricciones verticales relacionadas con precio, paridad o MFN requieren evaluación competitiva. Casos en Chile han terminado con eliminación de cláusulas que impedían ofrecer precios inferiores en otros canales.

La arquitectura prudente para el proyecto es, por tanto:

- calcular **costos individualizados** usando exclusivamente datos del propio transportista y del viaje;
- mostrar un intervalo o escenarios, no imponer una tarifa colectiva;
- permitir que el transportista cambie libremente su precio;
- no compartir precios futuros/sensibles de competidores;
- no castigar algorítmicamente a quien se aparte del precio sugerido;
- evitar cláusulas de paridad o exclusividad innecesarias;
- hacer transparente la comisión de la plataforma.

Ese diseño es una recomendación preventiva basada en principios observados por la FNE; **no constituye una opinión legal** y debería recibir revisión especializada antes de lanzar transacciones reales.

Una buena interfaz futura no diría “el precio correcto es $X”, sino:

**Costo incremental:** combustible + peajes + gasto específico del viaje.
**Costo económico:** incremental + tiempo + desgaste + proporción de costos fijos.
**Precio elegido por ti:** $X.
**Comisión:** $Y.
**Resultado neto estimado:** $Z.

Eso aprovecha el motor sin convertirse en un coordinador central de tarifas.

## Comparación con el proyecto actual

El repositorio debe interpretarse por estados, no por presencia de código. PR #34 sigue abierto y explícitamente indica que no autoriza código, facturación, despliegue ni merge. El mismo PR documenta que el proveedor integral de mapas/rutas seguía pendiente de decisión y que no existía benchmark empírico definitivo de alternativas.

PR #69 es un draft exclusivamente documental para Modo Ruta. Incluye planificación de GPS, OCR, catálogo, combustible, TAG, offline y capa económica, pero declara de forma explícita que no autoriza programar y que faltan revisiones contractuales/técnicas.

La consulta directa de PR #67 falló en esta sesión por un error de acceso de la herramienta. Por ello **no atribuyo como comprobado desde GitHub ningún contenido adicional de ese PR** más allá de las referencias que otros PR públicos hacen a él. PR #69 lo identifica como “A1 (A-97/A-98/A-99): primera APK privada de medición con Capacitor 8 · candidato 1a4ea72 (sin APK aún)”.

### Matriz competitiva funcional

| Capacidad | Proyecto efectivo/documentado | Gasmy | Relevancia ahora |
|---|---|---|---|
| Calcular combustible | **Sí**, motor determinístico/documentado | Sí | Esencial |
| Costos económicos completos | **Sí**, diseño más explícito que la evidencia pública de Gasmy | Parcial/desconocido en fórmula | Diferenciador |
| Margen y precio sugerido | **Sí** | Rentabilidad disponible, fórmula desconocida | Diferenciador |
| Cotización profesional | Sí/documentada | No es su foco principal visible | Diferenciador B2B pequeño |
| PDF/compartir | Sí/documentado | Comparte viajes/reportes | Importante |
| Historial | Sí | Sí | Importante |
| Cuentas/vehículos | Staging/documentado | Sí | Importante |
| Rutas reales | Decisiones/documentación; proveedor no debe confundirse con producción | Sí | Necesario antes de marketplace |
| Combustible CNE automático | Fuente investigada, integración no debe asumirse productiva | Sí | Alto valor, bajo costo |
| TAG automático | Pendiente/Modo Ruta documental | Sí | Alto valor para recurrencia |
| GPS de viajes | Experimental/documental, no producción pública | Sí | Posterior a validación |
| Bluetooth auto-inicio | No productivo | Sí | Conveniencia, no esencial |
| OCR boletas | Plan/documentación, no productivo | Sí | Posterior |
| Patente→vehículo | No | Sí | Nice-to-have |
| Seguimiento flota | No | Sí | Fuera del foco inicial |
| Marketplace | Decididamente pospuesto | No como propuesta central actual | Debe validarse manualmente primero |
| Costos del transportista dentro del marketplace | Motor ya disponible | No se observa marketplace | Potencial ventaja central |
| Backhaul | No implementado | No foco visible | Potencial diferenciador |

La ventaja competitiva real hoy no es la cantidad de automatizaciones. Es la combinación de **motor económico transparente + generación de cotización + eventual conocimiento histórico del costo individual de cada transportista**. Esa base permite construir una futura recomendación de precio mucho más defendible que “los demás están cobrando $X”.

### Qué falta para captar transportistas

Las funcionalidades con mayor probabilidad de mejorar adquisición/retención antes del marketplace son: rutas reales confiables, combustible actualizado con fuente/fecha, TAG/peajes razonablemente automatizados, cotización compartible extremadamente rápida e historial que permita ver “cuánto gané/perdí”. La propia evolución de Gasmy muestra que el valor percibido aumenta cuando la herramienta elimina ingreso manual.

Pero no todas deben desarrollarse simultáneamente. **La prioridad debería ser reducir minutos por cotización, no igualar la lista de features de Gasmy.**

Funciones que pueden esperar: navegación turn-by-turn propia, identificación automática por patente, voz, GPS dedicado, corta corriente, gestión de flotas compleja, telemetría avanzada, IA generativa y OBD-II. Ninguna de ellas es necesaria para demostrar que transportistas vuelven a calcular/cotizar ni que clientes están dispuestos a solicitar fletes.

### Viabilidad de mantener gratis la calculadora

Es económicamente plausible mientras la aplicación limite los componentes que escalan con uso. La CNE ofrece datos de combustible gratuitamente y Mapbox ofrece actualmente 100.000 Directions requests mensuales gratis y 25.000 MAU de mapas móviles antes de cobro; OCR on-device puede ser gratuito.

El mayor riesgo de costo no es el motor matemático: son mapas/geocodificación intensivos, navegación, almacenamiento de fotos, GPS continuo, notificaciones, soporte humano y futuras transacciones.

Por eso el modelo “calculadora gratis para adquirir oferta” es viable si la monetización futura ocurre en una capa separada: comisión por flete intermediado, tarifa al generador de carga, suscripción B2B o servicios opcionales. Gasmy está siguiendo una lógica comparable al desplazar monetización hacia empresas mientras mantiene bajo el costo de entrada de particulares.

## Riesgos, oportunidades y hoja de ruta recomendada

### Riesgos principales

**Liquidez del marketplace:** es el riesgo número uno. Tener 5.000 transportistas registrados no sirve si una solicitud en San Antonio un martes a las 16:00 no encuentra vehículo apropiado. La métrica debe ser densidad por corredor/tipo/hora, no usuarios totales.

**Carrera al precio más bajo:** una subasta abierta sin guardrails puede convertir la plataforma en un mecanismo de compresión de márgenes. El motor de costos permite contrarrestarlo mostrando rentabilidad individual antes de aceptar.

**Desintermediación:** una vez presentado cliente y transportista, ambos tienen incentivo a negociar directamente el siguiente viaje para evitar comisión. La plataforma tendrá que entregar valor recurrente —pago protegido, seguro, facturación, historial, cargas de retorno, reputación, garantías— suficiente para justificar permanecer dentro.

**Fraude y disputas:** “carga no entregada”, espera no informada, dimensiones distintas, daño, no-show, kilometraje extra y pago rechazado aparecen inevitablemente en marketplaces reales. El software no elimina la necesidad de reglas operacionales.

**Responsabilidad y regulación:** cuanto más intervenga la empresa en tarifa, asignación, pago y ejecución, más importante será definir jurídicamente si actúa solo como intermediaria o asume obligaciones adicionales. Esto requiere diseño legal antes de producción.

**Dependencia de proveedores:** Mapbox/Google pueden cambiar precios y condiciones. El repositorio ya va en la dirección correcta al separar proveedor de rutas del motor de costos; PR #34 expresamente mantiene pendiente la decisión del proveedor integral.

**Privacidad:** GPS continuo revela domicilio, clientes, horarios y patrones laborales. Gasmy ya necesita una política explícita y permisos sensibles precisamente por este motivo.

### Oportunidades prioritarias

**Primera: “¿Cuánto debería cobrar?”**. Es un problema previo a cualquier marketplace y ya existe parte importante del motor. Si el producto se vuelve la herramienta habitual para responder esa pregunta, el marketplace adquiere oferta con costo marginal mucho menor.

**Segunda: viajes de retorno.** El transportista ya asumirá gran parte del costo de regresar; por eso puede aceptar una carga adicional a un precio menor que un viaje dedicado y aun mejorar su resultado económico. La aplicación puede calcular explícitamente el costo incremental del desvío, evitando la simplificación peligrosa de “retorno = barato”.

**Tercera: cotización→solicitud.** El primer marketplace no necesita una pantalla nueva. Puede comenzar cuando una cotización diga: “¿Quieres recibir solicitudes parecidas a esta?” y cuando un cliente que recibe el PDF pueda pedir “buscar transportista”.

**Cuarta: datos propios de costo.** Con consentimiento, la plataforma podría aprender qué tipo de viajes son económicamente atractivos para cada transportista sin divulgar su estructura de costos a compradores ni competidores.

**Quinta: reputación basada en ejecución, no solo estrellas.** Puntualidad, cancelaciones, documentación, reclamos, evidencia de entrega y consistencia de servicio son señales más útiles que una calificación genérica.

### Prioridad de hoja de ruta

**P0 — Mantener el foco actual:** cerrar validación económica de la calculadora, confiabilidad del motor, UX móvil, PDF/WhatsApp y medición de recurrencia. No introducir marketplace aún. Esta dirección es coherente con las restricciones documentadas del proyecto y con PR #34/#69.

**P1 — Automatizar solo lo que reduzca fricción medible:** rutas reales, precio de combustible CNE y catálogo básico de peajes. Cada automatización debe tener entrada manual alternativa y fuente/fecha visibles.

**P2 — Convertir la calculadora en herramienta de rentabilidad:** costo incremental, costo económico, precio, comisión hipotética y utilidad neta. Esto prepara el futuro marketplace sin construirlo.

**P3 — Construir densidad de oferta por nicho:** escoger un corredor o segmento concreto —por ejemplo furgones/camiones livianos en RM–Valparaíso o distribución interurbana recurrente— en vez de “fletes en todo Chile”.

**P4 — Validar demanda manualmente:** captar solicitudes reales y realizar matching humano mediante WhatsApp/formulario antes de escribir algoritmos de asignación.

**P5 — Añadir transacción solo cuando exista recurrencia:** reputación, pagos, seguros/garantías y disputas después de comprobar que clientes y transportistas repiten.

**P6 — Automatización avanzada:** GPS, Bluetooth, OCR, patente, matching algorítmico y navegación propia solo cuando cada uno elimine un cuello de botella observado.

## Experimentos para validar el marketplace antes de programarlo

El objetivo no es preguntar “¿usarías un marketplace?”, sino observar comportamiento con dinero, tiempos y cargas reales.

| Experimento | Ejecución sin marketplace | Métrica de decisión | Qué valida |
|---|---|---|---|
| Lista de espera de transportistas | Al terminar una cotización: formulario voluntario “quiero recibir oportunidades” | ≥20–30% de usuarios recurrentes interesados | Oferta latente |
| Solicitudes de clientes | Landing/formulario con origen, destino, vehículo, carga y fecha | % que completa + % que responde al contacto | Demanda real |
| Concierge matching | Matching manual de 20–50 solicitudes | Tiempo hasta primera oferta; % con ≥2 transportistas | Liquidez |
| Precio basado en costos | Mostrar al transportista su costo y pedir precio final | Dispersión y margen sobre costo | Formación de precios |
| A/B subasta vs precio sugerido | Un grupo oferta libre; otro ve referencia individual de costo | Margen, aceptación, satisfacción | Riesgo de carrera a la baja |
| Retorno | Preguntar próximo regreso y ofrecer carga compatible manualmente | % de retornos aceptados | Valor de backhaul |
| Comisión simulada | Mostrar “recibirías $X después de comisión 5/10/15%” sin cobrarla | Variación en aceptación | Elasticidad de take-rate |
| Cliente paga por confianza | Oferta básica vs transportista verificado/garantizado con recargo | Elección del cliente | Valor de verificación |
| Pago protegido manual ficticio | Explicar condiciones y preguntar método preferido, sin recaudar | % que prefiere plataforma aunque cueste más | Valor del escrow/pago |
| Repetición | Volver a ofrecer coincidencia al mismo cliente/transportista | Repetición 30/60 días | PMF temprano |

Antes de desarrollar un marketplace, establecería tres puertas cuantitativas:

**Puerta de oferta:** al menos 30–50 transportistas realmente contactables dentro de un mismo microsegmento, no solo registrados.

**Puerta de liquidez:** en el corredor piloto, al menos 70% de solicitudes válidas debería recibir una oferta viable dentro del SLA definido durante el experimento manual.

**Puerta económica:** después de incorporar una comisión hipotética, el transportista debe seguir observando utilidad positiva y el cliente debe seguir prefiriendo la operación frente a su alternativa actual.

La señal más importante sería que el servicio manual empiece a resultar **incómodo de operar por volumen**. Ese es el momento para automatizar matching, pagos y asignación; hacerlo antes equivale a programar una hipótesis.

La recomendación final es conservar la calculadora gratuita como **motor de adquisición y capa de inteligencia económica**, competir con Gasmy solo en automatizaciones directamente ligadas a recurrencia y construir el futuro negocio alrededor de una propuesta que Gasmy no demuestra públicamente: **“te consigo trabajo, pero primero sé si ese trabajo realmente te conviene”**. El orden óptimo es calculadora útil → transportistas recurrentes → solicitudes manuales → backhaul/nicho → matching gestionado → pagos/confianza → marketplace automatizado.
