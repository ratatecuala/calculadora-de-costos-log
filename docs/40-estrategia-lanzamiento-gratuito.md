# 40 · Estrategia de lanzamiento gratuito y hoja de ruta frente a Gasmy y la intermediación de fletes

> **Estado: PROPUESTO.** Solo documentación, en rama aislada. No cambia ninguna decisión vigente hasta que el propietario la apruebe y quede registrada en #43 y [07](07-decisiones.md). No autoriza programar, iniciar MR1, intervenir A1, cambiar fórmulas, IVA o márgenes, contratar servicios, crear cuentas, desplegar ni fusionar.
>
> **Pedido del propietario (02-12-2026, 12:21 hora de Chile, hilo del proyecto):** revisar la investigación de Deep Research sobre Gasmy, MiCupo y la intermediación de fletes; actualizar la propuesta estratégica y la hoja de ruta (lanzamiento gratuito sin entrevistas previas, funciones imprescindibles para competir con Gasmy, integración futura de CNE, TAG, GPS, rutas y catálogo, indicadores de adopción, recurrencia y abandono, diferenciación por rentabilidad y cotizaciones profesionales, requisitos mínimos del MVP comercial y marketplace como modelo futuro); contrastar con GitHub e identificar qué se reutiliza y qué falta.
>
> **Fuente:** [informe Deep Research del 02-12-2026](https://github.com/ratatecuala/calculadora-de-costos-log/blob/47b4a3f0d0f5c499fac882d59c9c462171a3dd1f/docs/investigaciones/2026-12-02-gasmy-micupo-intermediacion.md), archivado por GPT en el PR #70 (en adelante, **DR**). Se respetan sus niveles de certeza (*comprobado*, *declarado*, *estimación*, *desconocido*). Muchas citas del informe no traen URL y quedan pendientes de recuperar ([índice del PR #70](https://github.com/ratatecuala/calculadora-de-costos-log/blob/47b4a3f0d0f5c499fac882d59c9c462171a3dd1f/docs/investigaciones/README.md)). Este documento no agrega investigación externa propia (A-86).

---

## 0. Resumen en lenguaje simple

1. **Gasmy no gana por calcular mejor, gana por pedir menos datos.** Según DR, su ventaja está en automatizar la captura: GPS en segundo plano, detección de TAG, inicio por Bluetooth, precios CNE, boletas por foto y patente→vehículo. Su fórmula de rentabilidad no es pública. Nuestro motor (costo por partida, procedencia, remuneración separada de ganancia, modalidades A-89) es más explícito que lo que Gasmy muestra.
2. **No conviene copiar a Gasmy función por función.** DR recomienda «reducir minutos por cotización, no igualar la lista de funciones». Proponemos competir en **rentabilidad + cotización profesional**, y automatizar solo lo que más escritura ahorra: **combustible CNE, peajes y ruta**, siempre con alternativa manual.
3. **El lanzamiento gratuito ya es la dirección aprobada** (A-08, A-89). Lo nuevo es **quitar las entrevistas previas** de la puerta 0 (A-85) y validar con el uso real. Necesita tu registro formal (D-EST-1).
4. **Hace falta un canal mínimo para medir uso.** Hoy la app no envía nada (A1 sin Internet, D-MR-8 sin nube). Sin medición, el lanzamiento no valida nada. Recomendación: estadísticas de Google Play + un contador anónimo propio, sin datos personales (D-EST-4).
5. **MVP comercial más corto.** Modo Ruta sin GPS ni OCR obligatorios, cotización profesional, datos manuales con fuente y fecha, base durable, privacidad, canal de distribución y medición (§5). GPS, OCR, TAG automático y catálogo completo quedan para después, cada uno con su puerta.
6. **Marketplace: sí como modelo futuro, pero gestionado y acotado.** DR recomienda empezar por **intermediación gestionada en un nicho**, con **viajes de retorno** y **precio sugerido individual por costos** (no tarifa colectiva), validada manualmente antes de programar. A-16 y A-17 siguen vigentes: hoy no se desarrolla (§8).
7. **MiCupo no es competidor directo** (carpooling y encargos con comisión de 17,5 %), y DR no encontró relación con Gasmy.
8. **La mayor parte se reutiliza.** Falta sobre todo: capa visual Modo Ruta, base durable, medición de uso, distribución, privacidad y soporte, y las integraciones asistidas (§9).

---

## 1. Qué dice la investigación (resumen de DR)

### 1.1 Gasmy

| Tema | Hallazgo | Certeza (DR) |
|---|---|---|
| Producto | App para conductores que registra viajes, combustible, TAG, gastos y rentabilidad; gira hacia **gestión de flotas B2B** | Comprobado (sitio, tiendas) |
| Captura automática | Ubicación «siempre», inicio por Bluetooth del vehículo, detección de pórticos, boletas por foto, voz, patente→vehículo (v2.9.6) | Comprobado; proveedor de patente y OCR desconocido |
| Combustible | Precios de estaciones reportados a la CNE | Declarado |
| TAG | Dataset propio de tarifas con horarios punta y saturación, Arica a Puerto Montt | Declarado, sin auditoría |
| Consumo | Estimación por segmentos (ralentí, ciudad, carretera) desde v2.9.2 | Comprobado (notas de versión) |
| Rentabilidad («Modo Chofer») | Existe; **fórmula no pública** (depreciación, fijos, tiempo, margen) | Desconocido |
| Tecnología | Firebase (Auth, Firestore, Analytics), Mapbox, Google Maps si aplica | Comprobado (política de privacidad) |
| Precisión | Sus términos reconocen que combustible y peajes son estimaciones; no hay benchmark independiente | Comprobado / desconocido |
| Adopción | > 30.000 descargas (septiembre 2026), ~4,8/5 con pocas decenas de reseñas en iOS, comunidad de WhatsApp de > 200 usuarios | Declarado; sin DAU, MAU, retención ni ingresos públicos |
| Monetización | Pro iOS CLP 990/mes o 9.990/año; B2B con 30 días de prueba y propuesta a medida; intención de dejar gratis lo personal | Comprobado (tienda, sitio) y declarado |
| Fundadores | Estudiantes UAI; nació del problema de conocer la utilidad real conduciendo para Uber; GASMY SpA | Comprobado |

### 1.2 MiCupo

Plataforma de **viajes compartidos y encargos**, no de fletes comerciales: comisión 17,5 % IVA incluido (10 % rutas universitarias), pago vía MercadoPago o transferencia, verificación manual de conductores en 24–48 h, máximo tres viajes interurbanos diarios para **evitar** profesionalizar la actividad. Sociedad constituida el 27-02-2026. **Sin relación verificable con Gasmy** (DR).

### 1.3 Intermediación de fletes

- Competidores chilenos: Carga.cl (marketplace sin comisión en ciertos usos), TotalCarga (subasta), Kargu (retornos), FEX (gestionado *on-demand* en Santiago), QAPAQ (ofertas y remates con comisión), RutaLlena (retornos, 15 % de comisión con tope). Referentes: uShip, Uber Freight, Frete.com, sennder. Cifras de actividad: **declaradas**.
- Problema estructural: **capacidad ociosa y retornos vacíos** en un mercado muy fragmentado.
- Riesgos: liquidez (densidad por corredor, tipo y hora), carrera al precio más bajo en subastas, desintermediación, fraude y disputas, responsabilidad legal, privacidad del GPS.
- Precio sugerido: la FNE observa que las recomendaciones algorítmicas de precio pueden tener efectos competitivos. DR propone **costos individualizados con datos del propio transportista**, escenarios en vez de tarifa única, libertad total de precio y comisión transparente (recomendación preventiva, **no** opinión legal).

---

## 2. Contraste del pedido con las decisiones vigentes

| Pedido | Decisión vigente | Relación | Propuesta |
|---|---|---|---|
| Lanzamiento gratuito como captación y validación | A-08 (calculadora gratuita primero), A-89 (gratuidad durante la validación), A-16 (sin pagos ni Pro ahora) | **Coincide** | Mantener. «Gratuito» = sin cobro al transportista durante la validación, sin compromiso permanente (D-EST-2). DR lo considera **económicamente plausible** si se limitan los componentes que crecen con el uso (mapas, fotos, GPS continuo, soporte) |
| Sin entrevistas previas | A-85: la puerta 0 exige 0C (benchmark + entrevistas); 08 §0C | **Contradice** la puerta 0 | Reemplazar las entrevistas por **evidencia de uso real** (fase 1 adelantada) y conservar el benchmark de escritorio (ya cubierto en parte por DR). El índice del PR #70 lo anota como indicación del propietario del 02-12; falta registrarlo en #43 y 07 (D-EST-1). Las puertas de seguridad, calibración, privacidad y publicación **no** se eliminan |
| Validación comercial con el producto | 08 Fase 1: ≥ 10 transportistas, ≥ 30 cotizaciones, ≥ 80 % sin ayuda, ≥ 40 % vuelve en 2–4 semanas | **Coincide** | Base de los KPI de §6, con abandono y fuentes de medición |
| Competir con Gasmy | A-85 regla 4: el benchmark informa; **nunca** se ajustan costos, fórmulas ni márgenes para igualar a la competencia | **Compatible** (se compite en funciones y velocidad, no en fórmulas) | §4 |
| CNE, TAG, GPS, rutas, catálogo | #20 y #21 bloqueados para integración; D-10 ($0 en Google Routes); D-A4 (proveedor de rutas bloqueado); C-1 sin versiones completas; D-MR-9 a D-MR-12 manuales; D-MR-2 (GPS solo en viaje iniciado, sin «siempre») | **Coincide** como integración futura | Orden propuesto en §7. **D-MR-2 se mantiene** aunque Gasmy use ubicación «siempre»: es una diferencia deliberada de privacidad y batería |
| Indicadores de adopción, recurrencia y abandono | 08 Fase 1 («conteos en la base sin analítica invasiva»); docs/05 §5; A1 sin INTERNET; D-MR-8 sin nube | **Tensión técnica** | §6, D-EST-4 |
| Diferenciación por rentabilidad y cotización | A-85 (control económico, hipótesis), A-89, A-14, A-50, A-51, 37 §5.9 | **Coincide**, y DR la respalda | §3 |
| MVP comercial | 35 §15 (A7 + A7b); 37 §6.0 (MR1–MR8 + G-1 a G-5) | **Se propone acortar** | §5, D-EST-3 |
| Marketplace futuro | A-16 (no desarrollar ahora), A-17 (modelo no decidido); AGENTS.md §2 (fuera del primer lanzamiento) | **Compatible** como hipótesis | §8, D-EST-6 |
| Android primero | A-95, D-AND-1 a D-AND-7, A-97, A-101 | **Coincide** | Lanzamiento Android; web complementaria (D-AND-7) |
| Límites del pedido | A-97 a A-102 | **Respetados** | Sin código ni ramas de A1, #57, #65, #69 o #71 |

---

## 3. Posicionamiento y diferenciación

### 3.1 Matriz competitiva (DR, ajustada al estado del repositorio)

| Capacidad | Proyecto | Gasmy | Lectura |
|---|---|---|---|
| Costo por partida, remuneración separada de ganancia, procedencia | **Sí** (motor, A-89, snapshot v3) | Fórmula desconocida | **Diferenciador** |
| Precio sugerido con margen y precio final | **Sí** (A-50, A-81) | Rentabilidad sí, fórmula desconocida | **Diferenciador** |
| Cotización profesional PDF/WhatsApp sin costos internos | **Sí** (web, A-14, A-47) | No es su foco | **Diferenciador** |
| Estimado vs real por viaje | Medición #57, MR5 (diseño) | Registro automático de viajes | Paridad parcial |
| Historial y resumen | Sí (medición, cotizador) | Sí | Paridad |
| Combustible CNE automático | Investigado, bloqueado | Sí | **Brecha de alto valor y bajo costo** |
| TAG automático | Diseño MR8, bloqueado | Sí (declarado) | Brecha; depende de GPS y catálogo |
| Ruta y km automáticos | Bloqueado (D-10, D-A4) | Sí (Mapbox) | **Brecha relevante para captar** |
| GPS de viajes | Diseño MR3 | Sí, en segundo plano | Posterior |
| Boletas por foto | Diseño MR4 | Sí | Posterior |
| Patente→vehículo | No | Sí | *Nice-to-have*; DR: evaluar solo si el abandono en el alta lo justifica |
| Bluetooth, voz, flotas | No | Sí | Fuera de foco |
| Funciona sin conexión | **Sí** (A1) | Desconocido | Ventaja posible en ruta |
| Marketplace / retornos | No | No | Oportunidad futura (§8) |

### 3.2 Propuesta de valor (hipótesis A-85, por validar con el lanzamiento)

**«Antes de aceptar un flete, sabe si te deja plata, y cobra con una cotización profesional.»** A futuro (DR): **«te consigo trabajo, pero primero sé si ese trabajo te conviene»**.

| Eje | Qué ofrece | Base existente |
|---|---|---|
| ¿Cuánto debería cobrar? | Costo por partida, remuneración objetivo, precio sugerido, precio final | Motor, A-89, A-50, A-81 |
| ¿Me conviene este flete? | Simular espera, desvío y retorno; costo por km y por hora | 37 §5.9 (alcance aprobado como capa futura) |
| Cobrar con profesionalismo | PDF y WhatsApp numerados, sin costos internos | Cotizador, A-14, A-47, #52 |
| Datos honestos | Fuente y fecha por dato; «sin dato» ≠ 0 | A-88, D-AND-5 |
| Hecha para la ruta | Sin conexión, tema oscuro, mínimo toque, sin ubicación «siempre» | Modo Ruta, A1, D-MR-2 |

**Reglas que se mantienen:** no prometer ganancias ni exactitud sin evidencia (A-85 regla 1); el benchmark no ajusta fórmulas (A-85 regla 4); la precisión frente a Gasmy solo se afirma con pruebas de campo propias (DR: no existe benchmark independiente).

---

## 4. Funciones imprescindibles para competir

Criterio rector (DR): **reducir minutos por cotización y aumentar la recurrencia**, no igualar la lista de Gasmy.

| Función | Nivel | Por qué (DR) | Estado | Etapa |
|---|---|---|---|---|
| Cotizar en pocos pasos y compartir PDF/WhatsApp | **Imprescindible** | «Cotización compartible extremadamente rápida» | Motor + cotizador web | MR7 |
| Costo por partida, precio sugerido y precio final | **Imprescindible** | Diferenciador central | Motor, A-89 | MR7 |
| Registro de vehículo simple con autocompletado y «Otro»; rendimiento editable | **Imprescindible** | Patente→ficha→rendimiento editable→aprendizaje | A-92, requisito UX de #46 | MR1–MR2 |
| Historial de cotizaciones y viajes, «cuánto gané o perdí» en el mes | **Imprescindible** | Retención por historial acumulado | Medición #57 | MR2, MR5 |
| Viaje real y estimado vs real | **Imprescindible** (diferenciador) | Rentabilidad real | #57, A1 | MR2, MR5 |
| Sin conexión y respaldo | **Imprescindible** | Datos reales seguros | A1 | A2–A3 |
| **Precio de combustible CNE** con fuente y fecha, editable | **Prioritario P1** | Alto valor, bajo costo, API gratuita con token | #20 bloqueado (licencia, token, cuotas) | MR8 reducida |
| **Ruta y km automáticos** con alternativa manual | **Prioritario P1** | «Rutas reales confiables» para captar | Bloqueado (D-10, D-A4) | MR8 reducida |
| **Catálogo básico de peajes** (monto por ruta, sin detección GPS) | **Prioritario P1** | Alto valor para recurrencia | #21: catálogo versionado propuesto | MR8 reducida |
| Simular espera, desvío y retorno | Importante | Prepara retornos y marketplace | 37 §5.9 | MR7 |
| Clientes recientes | Importante | Velocidad | — | MR7 |
| GPS de viaje, TAG por cruces, OCR, patente, Bluetooth, voz, flotas | **Posterior** | «Solo cuando eliminen un cuello de botella observado» | Diseños MR3, MR4 | Tras la puerta 1 |

**Decisión clave (D-EST-3b):** DR indica que combustible, ruta y peajes automáticos mejoran la captación. Lanzar **sin** ellos es más rápido y $0 garantizado; lanzar **con** ellos exige resolver licencias (CNE), un proveedor de rutas ($0 hoy no garantizado) y el catálogo MOP. Recomendación: lanzar con **combustible CNE** si la licencia lo permite a $0 (es la de menor riesgo) y con **ruta y peajes manuales** más el enlace a Maps/Waze; medir el abandono en el paso de km y peajes para decidir el resto.

---

## 5. Requisitos mínimos del MVP comercial de lanzamiento gratuito

### 5.1 Comparación con la definición vigente

| | Vigente (35 §15, 37 §6.0) | Propuesto (D-EST-3) |
|---|---|---|
| Etapas Modo Ruta | MR1 a MR8 | **MR1, MR2, MR5 reducida, MR7**, y MR8 reducida solo para CNE si su licencia se confirma |
| Datos | Asistidos con fuentes aprobadas (G-1 completo) | **Manuales o declarados** con fuente y fecha; CNE opcional; enlace a Maps/Waze |
| GPS (MR3) y OCR (MR4) | Antes de MR5 | **Después** del lanzamiento |
| Catálogo (MR6) | Antes del MVP | Autocompletado de marca y modelo sin valores técnicos si C-1 no está listo (D-MR-11); 3CV/Consumo Vehicular como referencia futura, rotulada «homologación, no consumo real» |
| Validación económica (G-2) | Criterios de #12 con mediciones | Partidas no validadas como **declaradas** o **parciales** (A-85 regla 7) |
| Entrevistas (0C) | Requisito | Reemplazadas por KPI de uso (§6) |
| Medición de uso | Conteos en la base (fase 1) | Canal mínimo (D-EST-4) desde el primer día |

### 5.2 Lista de requisitos (cada uno con autorización propia)

**Producto**
1. A1 aceptada (requisito vigente de MR1; hoy `9a0d505` espera cotejo de Codex).
2. MR1, MR2, MR5 reducida y MR7.
3. A2 (APK firmada) y **A3 (SQLite)** antes de datos reales.
4. Glosario (#39) y primer uso guiado (#54) para «≥ 80 % sin ayuda».

**Confianza y cumplimiento (G-3)**

5. Aviso de privacidad y términos, con la vigencia de la Ley 21.719 verificada en fuente oficial (#17; A-84 regla 6). Los informes archivados se contradicen (01-12-2026 frente a 15-10-2027 por la Ley 21.855): **POR VALIDAR**, sin relajar la privacidad.
6. Eliminación de datos; respaldo y restauración probados.
7. Ficha *Data Safety* de Play coherente con lo que la app envía (incluido el contador de D-EST-4).
8. Tratamiento del IVA según la propuesta del PR #71 (selector), sin cambiar A-51 hasta su aprobación.

**Distribución y operación (G-4, G-5)**

9. Cuenta de Google Play (US$25, pago único) y verificación de desarrolladores (35 §11.3). Es gasto y cuenta: tu autorización (D-AND-4, revisar antes de enero de 2027).
10. Nombre comercial (A-07) y ficha de tienda.
11. Soporte simple y códigos de error E-xxx (MR7).
12. Medición de §6 operativa desde el día 1.

**Calidad (G-2 mínima)**

13. Casos dorados 64/64, A-89 y regresión comercial de Codex en verde; 0 P0/P1 en la última auditoría.
14. Viajes medidos del propietario contrastados por partida, como **evidencia de método** (no de precisión general).

---

## 6. Indicadores de adopción, recurrencia y abandono

### 6.1 Definiciones (umbrales iniciales propuestos, D-EST-5)

| Indicador | Definición | Umbral | Base vigente |
|---|---|---|---|
| Instalaciones | Netas por semana | Seguimiento | — |
| **Activación** | % de instalaciones que registra vehículo **y** completa una cotización o viaje en 7 días | ≥ 40 % | docs/05 §5.1–5.3 |
| **Cotización completada** | PDF o WhatsApp emitido | ≥ 30 en el periodo | Fase 1 |
| Transportistas activos | ≥ 1 cotización o viaje en el periodo | ≥ 10 | Fase 1 |
| **Recurrencia** | % de activados que vuelve en semanas 2 a 4 | ≥ 40 % | Fase 1 |
| Minutos por cotización | Mediana desde abrir hasta compartir | Seguimiento; meta a la baja | DR («reducir minutos») |
| Uso del diferenciador | % de activos que registra un viaje real o mira estimado vs real | Seguimiento; prioriza GPS/OCR | Fase 2 |
| Sin ayuda | % de cotizaciones sin contacto con soporte | ≥ 80 % | Fase 1 |
| **Abandono temprano** | % sin actividad tras el día 1; paso del alta o de la cotización donde se detiene | Seguimiento por paso | docs/05 §5.5 |
| **Abandono** | Activado sin actividad 30 días; desinstalaciones | ≤ 60 % a 30 días | Fase 1 «Abandono» |
| Interés en oportunidades | % de recurrentes que marca «quiero recibir solicitudes» (§8.3) | 20–30 % (DR) | Nuevo |
| Valor percibido | 1–2 preguntas voluntarias tras la 3.ª cotización | Seguimiento | Fase 1 (encuesta) |

La encuesta y la marca de interés son **voluntarias y posteriores al uso**: no son entrevistas previas ni bloquean el lanzamiento. DR advierte que «descargas» no equivale a usuarios activos: la puerta 1 se evalúa con activación y recurrencia, no con instalaciones.

### 6.2 Cómo medirlos (D-EST-4)

| Opción | Qué mide | Costo | Privacidad | Esfuerzo |
|---|---|---|---|---|
| **A. Google Play Console** | Instalaciones, desinstalaciones, retención de adquisición, fallos | $0 con la cuenta | Agregado | Bajo; no mide cotizaciones |
| **B. Contador anónimo propio** (eventos `alta_completa`, `cotizacion_compartida`, `viaje_cerrado`, `abandono_paso_n`, con identificador aleatorio de instalación) en un Worker de Cloudflare | Activación, recurrencia, abandono por paso, minutos por cotización | $0 en plan gratuito (**a confirmar**) | Sin direcciones, montos, ubicaciones ni patente; aviso y opción de desactivar | Medio: permiso INTERNET, contrato de eventos, Worker nuevo |
| C. Cuentas opcionales (A6, Supabase) | Todo, por usuario | $0 en plan gratuito | Datos personales; exige #17 | Alto; adelanta MR9 |
| D. Analítica de terceros (Firebase Analytics, como Gasmy) | Todo | $0 a variable | Envía datos a terceros; contradice «sin analítica invasiva» | Bajo |

**Recomendación: A + B.** D no se recomienda aunque Gasmy la use: contradice la fase 1 y A-18.

---

## 7. Integraciones futuras

| Integración | Hallazgo DR | Estado vigente | Bloqueos | Orden propuesto |
|---|---|---|---|---|
| **Combustible CNE** | API oficial gratuita con registro y token; precio local/regional con fecha y fuente, editable; no hace falta la estación exacta | #20 bloqueado | Licencia de reutilización, token solo en servidor, cuotas | **1.º** (posible en el lanzamiento, D-EST-3b) |
| **Rutas** | Mapbox Directions 100.000/mes gratis, luego US$2/1.000; navegación propia innecesaria; abrir Waze/Maps es más barato | D-10 $0, D-A4 bloqueado | Facturación (franquicia ≠ $0 garantizado), retención e inferencia, licencia | **2.º**, detrás de la interfaz de proveedor existente; decisión aparte |
| **Peajes / TAG** | DGC MOP publica tarifas 2026 por concesión y categoría; la dificultad es mantener un catálogo normalizado; detección = catálogo + GPS + sentido + deduplicación | #21: catálogo versionado propuesto; D-MR-10 | Licencia, extracción, categorías, redondeo | **3.º** catálogo por ruta sin GPS; detección por cruces tras GPS |
| **Catálogo vehicular** | 3CV / Consumo Vehicular (homologación, WLTP desde 10-2025): referencia, no consumo real; patente→vehículo sin API pública oficial | #46, C-1, D-MR-11 | Licencia, cobertura de vehículos comerciales | **4.º** autocompletado; valores de referencia con rótulo |
| **GPS** | Servicio en primer plano solo durante viaje explícito; segundo plano cuesta batería y tiene restricciones de Play | MR3/A5, D-MR-2 | A3, pruebas con Waze | **5.º** según «uso del diferenciador» |
| OCR | ML Kit en el teléfono, gratis y sin conexión; boletas agregan complejidad (IVA, duplicados, borrosas) | MR4/A4 | Validar que registrar gastos aumenta recurrencia | Posterior |

Cada integración exige: fuente con permiso de uso, procedencia y fecha visibles, alternativa manual, nunca cero por falta de dato, y autorización expresa (A-101).

---

## 8. Marketplace como modelo de negocio futuro

**Estado:** A-16 y A-17 vigentes; marketplace fuera del primer lanzamiento (AGENTS.md §2). Se propone registrarlo como **hipótesis principal de monetización futura** (D-EST-6), con el modelo que recomienda DR.

### 8.1 Modelo propuesto (DR)

| Elemento | Propuesta |
|---|---|
| Tipo | **Intermediación gestionada** en un nicho geográfico y de servicio, evolucionando a automática solo cuando el volumen lo exija |
| Foco | **Viajes de retorno y capacidad ociosa** |
| Precio | **Costo individual** del transportista (desembolso incremental, costo económico, resultado a ese precio); el transportista elige su precio; comisión transparente; sin tarifa colectiva ni penalización por apartarse; sin cláusulas de paridad (FNE, revisión legal pendiente) |
| Entrada | Desde la cotización: «¿quieres recibir solicitudes parecidas?»; y el cliente que recibe el PDF puede pedir «buscar transportista» |
| Confianza | Verificación de identidad, licencia, vehículo, permiso, revisión técnica, SOAP; decidir seguro de carga (el SOAP **no** cubre mercadería) |
| Reputación | Basada en ejecución (puntualidad, cancelaciones, documentación, reclamos), no solo estrellas |

Mostrar «costo incremental / costo económico / precio / comisión / resultado neto» **no cambia fórmulas**: reutiliza A-89 con una partida nueva de comisión que requerirá casos dorados y autorización cuando corresponda.

### 8.2 Secuencia (DR) y encaje en las fases

calculadora útil → transportistas recurrentes → solicitudes manuales → retornos en un nicho → matching gestionado → pagos y confianza → marketplace automatizado.

| Paso | Fase A-84 | Requisito |
|---|---|---|
| Calculadora y recurrencia | Fase 1 (lanzamiento) | Puerta 1 |
| Marca de interés «quiero recibir oportunidades» | Fase 1 | Contador (D-EST-4); consentimiento |
| Solicitudes manuales por formulario y WhatsApp; matching humano de 20–50 | Nueva «fase M1» | Autorización; aviso de privacidad para clientes; sin cobros |
| Retornos en un corredor (ej. RM–Valparaíso, furgones y camiones livianos) | M1 | Elegir el nicho (DATO FALTANTE) |
| Comisión simulada (5/10/15 %) sin cobrar | M1 | — |
| Transacción, pagos, seguros, disputas | «M2» | Diseño legal y tributario previo; decisión de modelo (A-17) |

### 8.3 Puertas cuantitativas antes de programar el marketplace (DR)

- **Oferta:** 30–50 transportistas realmente contactables en un mismo microsegmento.
- **Liquidez:** ≥ 70 % de solicitudes válidas con una oferta viable dentro del plazo, en el piloto manual.
- **Económica:** con la comisión hipotética, el transportista mantiene utilidad positiva y el cliente prefiere la operación frente a su alternativa.
- Señal para automatizar: el matching manual se vuelve **incómodo de operar por volumen**.

### 8.4 Riesgos

Liquidez, carrera al precio más bajo, desintermediación, fraude y disputas, responsabilidad jurídica (intermediario o algo más), privacidad, y **conflicto de interés** entre mostrar cuánto cobrar y cobrar comisión. Ninguna transacción real sin revisión legal especializada.

---

## 9. Qué se reutiliza y qué falta

### 9.1 Reutilización (estimaciones de 35 §4 y 37 §3.1, no medidas)

| Pieza | Origen | Uso | Reutilización |
|---|---|---|---|
| Motor y casos dorados 64/64 | `src/engine/` (#34) | Cotización, estimado | 100 % |
| Motor A-89 | #65 `3dfd932` | Simplificada y detallada | 100 % |
| Procedencia y snapshot v3 | A-88 | Fuente y fecha por dato | 100 % |
| Lógica de medición | `src/medicion/` (#57) | Viaje real, historial, respaldo | ~90 % |
| Alta guiada | A-92 | Registro de vehículo | Lógica 100 %, interfaz nueva |
| Cotizador (cálculo, vista, PDF, numeración) | `clientQuote.ts`, `QuoteView.tsx`, A-47, #52 | Cotización profesional | Lógica ~90 %, interfaz nueva |
| Enlace a Maps | `mapsUrl.ts` | Ver ruta y navegar | 100 % |
| Interfaz de proveedor de rutas y Worker `/api/route` | #34 | Ruta automática futura | ~100 % (CORS para la app) |
| Armazón Android | A1 (#67) | Base del APK | 100 % tras aceptar A1 |
| Contratos Modo Ruta | [38](38-contrato-modo-ruta.md) v1.1.1 | MR2, MR5, MR7 | 100 % (Codex pendiente) |
| Capa de análisis económico | 37 §5.9 | Retornos, desvíos, comisión simulada | Diseño 100 % |
| Experiencia del Worker de medición | `medicion-privada` | Patrón para el contador | Patrón; Worker nuevo |
| Supabase staging, RLS | #34, #52 | Cuentas (opción C) | ~80 % (A6) |
| Pruebas y CI de Codex | Vitest, Playwright, fase0-medicion | Regresión | 100 % |
| Investigaciones archivadas | PR #70 | Integraciones y marketplace | Ocho informes |

### 9.2 Desarrollo pendiente

| Pieza | Para | Etapa | Responsable (A-86) |
|---|---|---|---|
| Capa visual y armazón Modo Ruta | Lanzamiento | MR1 | Claude; Codex revisa |
| Ciclo del viaje sin GPS | Lanzamiento | MR2 | Claude; Codex |
| Estimado vs real y resumen del mes | Lanzamiento | MR5 reducida | Codex (cálculo); Claude |
| Cotización móvil, PDF/WhatsApp nativos, clientes recientes | Lanzamiento | MR7 | Claude; Codex |
| Firma y SQLite | Lanzamiento | A2, A3 | Claude; Codex |
| **Contrato de eventos y contador anónimo** | KPI | Nueva «L1» | Claude (diseño); Codex (pruebas de privacidad) |
| Privacidad, términos, Data Safety | Publicar | G-3 | Propietario; Deep Research (#17) |
| Ficha, nombre, soporte, cuenta de Play | Publicar | G-5 | Propietario |
| Glosario y primer uso guiado | «Sin ayuda» | #39, #54 | Claude |
| Ingesta CNE (si D-EST-3b) | Captación | MR8 reducida | Claude; Codex |
| Catálogo de peajes por ruta | Posterior | MR8 | Claude; Codex; licencia |
| Proveedor de rutas | Posterior | MR8 | Decisión aparte (D-A4) |
| Marca de interés y formulario de solicitudes | Marketplace M1 | Posterior | Claude; revisión legal |

---

## 10. Hoja de ruta actualizada (propuesta)

Se conservan las fases A-84. Cambian la puerta 0 (sin entrevistas) y el contenido de la fase 1, que pasa a ser el lanzamiento gratuito. La prioridad sigue el orden P0–P6 de DR.

| Paso | Qué | Prioridad DR | Depende de | Puerta / decisión |
|---|---|---|---|---|
| **E0 · Ahora** | Cerrar A1 (cotejo de Codex de `9a0d505`, compilación); Codex valida 38 v1.1; PR #71 (IVA) | P0 | — | A1 aceptada |
| **E1 · Decisiones** | D-EST-1 a D-EST-7 | P0 | Este documento + auditoría de GPT | Tu aprobación, registro en #43 y 07 |
| **E2 · MVP de lanzamiento** | MR1 → MR2 → MR7 → MR5 reducida; A2, A3; contador L1; glosario y primer uso; CNE si D-EST-3b | P0–P1 | E0, E1 | Autorización por etapa (A-101) |
| **E3 · Preparación** | Privacidad y términos (#17), Data Safety, nombre, ficha, soporte, cuenta de Play | P0 | E2 | Gasto y cuenta: tu autorización |
| **E4 · Lanzamiento gratuito = fase 1** | Prueba cerrada y luego abierta (D-EST-7); seguimiento semanal de §6 | P0 | E3 | Autorización de publicación (G-5) |
| **E5 · Puerta 1** | Informe de activación, recurrencia, abandono y minutos por cotización | — | 4–8 semanas (DATO FALTANTE) | Seguir, corregir y repetir una vez, o replantear |
| **E6 · Automatizar lo que reduce fricción** | Ruta, peajes por ruta, catálogo; luego GPS, TAG por cruces, OCR según los datos de abandono | P1, P6 | Puerta 1; fuentes aprobadas | Una autorización por integración |
| **E7 · Rentabilidad para decidir** | Costo incremental, retorno, comisión hipotética (37 §5.9) | P2 | MR5, MR7 | Autorización; casos dorados si hay partida nueva |
| **E8 · Marketplace M1 (manual)** | Nicho, marca de interés, solicitudes y matching humano | P3–P4 | Puerta 1; §8.3 | Decisión de modelo (A-17); revisión legal |
| **E9 · Transacción y automatización** | Pagos, seguros, reputación, matching | P5–P6 | Puertas de oferta, liquidez y económica | Autorización e inversión (DATO FALTANTE) |

**En paralelo, sin bloquear:** 0B continúa con mediciones del propietario; benchmark de escritorio de 0C ya cubierto en parte por DR.

---

## 11. Decisiones pendientes del propietario

| ID | Pregunta | Recomendación |
|---|---|---|
| **D-EST-1** | ¿Se quitan las entrevistas de la puerta 0 (A-85, 0C) y se valida con el uso real del lanzamiento? | **Sí.** Conservar benchmark de escritorio y las puertas de seguridad, calibración, privacidad y publicación |
| **D-EST-2** | ¿«Gratuito» es durante la validación, sin compromiso permanente? | **Sí**, dicho en los términos |
| **D-EST-3** | ¿Se adopta el MVP reducido de §5 (sin GPS, OCR ni TAG automático obligatorios)? | **Sí** |
| **D-EST-3b** | ¿Se incluye combustible CNE en el lanzamiento si su licencia permite uso a $0? | **Sí**, condicionado a la licencia; ruta y peajes manuales |
| **D-EST-4** | ¿Cómo se miden adopción, recurrencia y abandono? | **A + B**: Play Console y contador anónimo propio con aviso y opción de desactivar |
| **D-EST-5** | ¿Se aprueban los umbrales de §6.1 como iniciales? | Sí, revisables en la puerta 1 |
| **D-EST-6** | ¿Se registra el marketplace gestionado con foco en retornos como hipótesis principal de monetización, manteniendo A-16 y A-17? | **Sí**, sin desarrollo hasta la puerta 1 y §8.3 |
| **D-EST-7** | ¿Primer lanzamiento como prueba cerrada de Play o abierta? | Prueba cerrada primero (verificar en la documentación oficial de Play los requisitos de prueba para cuentas nuevas antes de decidir) |

---

## 12. Qué no se hizo

- No se modificó código, A1, ni las ramas de #57, #65, #67, #69, #70 o #71.
- No se cambiaron fórmulas, IVA, márgenes ni históricos; no se modificó A-89.
- No se inició MR1, no se crearon cuentas, no se contrataron servicios ni se desplegó.
- No se hizo investigación externa propia (A-86); todo dato competitivo viene de DR, con sus niveles de certeza, y sus citas sin URL siguen pendientes de recuperar.
- No se registró nada como aprobado en 07 ni en #43.
