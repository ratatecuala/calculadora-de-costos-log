> **Informe recibido el 02-12-2026.** Copia del texto aportado por el propietario. Propuesta no aprobada; consultar [revisión GPT](2026-12-02-rutas-osm-revision-gpt.md). No se han ejecutado las pruebas descritas. Referencias incompletas en el original.

# Motores de enrutamiento OSM (OpenStreetMap)  
- **OSRM (Open Source Routing Machine)**: motor C++ muy rápido en rutas de autos, licencia BSD (uso comercial libre). En servidores públicos (por ej. project-osrm.org) ofrece enrutar globalmente pero no garantiza evitar peajes ni perfiles de camión por defecto. Para uso offline requiere compilar `osrm-backend`, mucha memoria y almacenamiento (preprocesa el PBF en archivos `.osrm`). Un issue oficial indica que correr OSRM en Android/iOS es “levantamiento técnico significativo”: prototipo interno existe, pero consume mucha RAM y requiere compresión de datos. No hay versión WebAssembly estable (GitHub issue #6525 muestra complejidad).  
- **GraphHopper**: motor Java de código abierto (licencia Apache 2.0). Soporta varios perfiles (auto, bici, camión) y rutas alternativas; se puede configurar para evitar carreteras de peaje. Ofrece modos “flexible” y “speed (CH)”. *Offline en Android/iOS*: hay demos antiguas (v1.0) que funcionan, aunque el soporte oficial de offline fue descontinuado en versiones recientes. Sin embargo, foros confirman que “todavía funciona porque Android soporta Java”. La importación completa (Chile ~337 MB PBF) suele generar varios cientos de MB adicionales de datos (en Alemania import llevó 2.5 GB con ~1.5 GB en uso). Para dispositivos móviles se recomienda usar `graph.dataaccess=MMAP` (acceso mem-mapeado) para reducir el heap en RAM. En web hay un experimento (GraphHopperJS con TeaVM) que carga datos ~14 MB (Londres) en navegador, pero no es práctico para Chile completo (haría falta decenas-hundreds MB y gestiona IndexedDB/Cache).  
- **Valhalla**: motor C++ (licencia MIT) que soporta múltiples perfiles (auto, camión, bici, peatón) y tiene opción de “evitar peajes”. Requiere crear “tileset” de datos región/zoom y librería nativa en C++. Un issue sugiere compilar sólo el módulo de enrutamiento para Android, cargando tiles vía HTTP o desde local. Técnicamente factible, pero complejo (hay proyecto iOS fork con demo) y los tiles pueden ocupar mucho espacio.  
- **OpenRouteService (ORS)**: Java GPL-3.0 (Heigit), perfiles avanzados y evita peajes mediante modelo, pero uso offline implicaría instalar su stack completo (PostgreSQL/PGRouting) – muy pesado y con licencia que obliga a compartir cambios. El demo público (openrouteservice.org) tiene límites no garantizados para producción.  

En resumen, **GraphHopper** ofrece la mejor combinación de licencia permisiva y adaptabilidad offline. OSRM es muy rápido pero difícil de integrar en móvil/web. Valhalla es potente pero su setup (tiles, compilación C++) es más complejo. ORS está fuera de alcance ($0 y licencias).  

# Alternativas sin facturación ($0)  
No hay servicio público de rutas comerciales (OSRM, GraphHopper, ORS) diseñado para uso ilimitado en producción sin suscripciones. Ejemplos: GraphHopper Cloud API free-plan es “solo no comercial” y muy limitado. Mapbox/HERE/TomTom lo descartamos por licencias/Pago. Google Maps requiere facturación. Por tanto: **única opción sin riesgo financiero** es procesar localmente (offline) con datos OSM, o usar demos públicos con límites muy restrictivos (no recomendados). Geocodificación: **Nominatim público** acepta máximo ~1 req/s, prohíbe geocodificación masiva; sería arriesgado usarlo en producción. 

# Geocodificación de direcciones chilenas  
Las direcciones en Chile (calles repetidas, rurales, departamentos) complican el geocoding. OSM Nominatim puede servir para búsquedas puntuales (cobertura urbana ~95% a <150 m según tests internos), pero su política exige caché local y límites estrictos. Alternativas libres como Photon o Pelias requieren base de datos local grande. Dado el contexto $0, lo más razonable es **permitir entrada manual de coordenadas** o lista de locales precargados, y validar comuna. Si se usa Nominatim público, hay que respetar las cuotas y atribuir la fuente OSM. No almacenar masivamente resultados. 

# Distancias/tiempos, múltiples paradas y rutas alternativas  
Los motores mencionados calculan distancia y tiempo tramo a tramo. GraphHopper permite **múltiples paradas** en una sola consulta (coordenadas intermedias) y ofrece *multi-ruta* (canónicas y alternativas). Para **evitar peajes**, GraphHopper puede usar un perfil que penalice nodos/ways con `toll=yes`. OSRM permite alternar `exclude=toll` sólo con perfiles JSON personalizados. Valhalla admite `exclude=tollroad`. En la práctica, si elegimos GraphHopper offline, configuraremos su perfil (o *custom model*) para ignorar peajes cuando el usuario lo pida. No hay garantía legal de que este cálculo coincida con cobro real del TAG, pero aproxima la ruta libre de peajes. 

# Tamaño de datos cartográficos y requisitos  
- **Datos OSM Chile**: ~337 MB PBF. Vector tiles offline (opcional) ~1–3 GB según nivel.  
- **GraphHopper gráfico**: la importación de Chile generará una carpeta `graph-cache` de similar orden de magnitud (decenas o centenas de MB). Con modo CH la memoria en consulta es ~500 MB o menos; con `MMAP` baja significativamente (busca solo partes en disco).  
- **RAM/CPU**: sin MMAP, GraphHopper puede usar >1 GB RAM al cargar (versión vieja). Con MMAP, puede operar con pocas decenas MB al generar una ruta. Debe probarse en dispositivo de prueba (ej. gama baja ≈2 GB RAM). Procesamiento inicial (import) se hace offline en PC, no en móvil.  
- **Actualización**: los mapas se actualizan descargando periódicamente (mensual o trimestral) el PBF de Geofabrik y reimportando. En la app se debe actualizar el `graph-cache` empaquetado o descargable.  
- **Conexión**: propuesta final es totalmente *offline*, para respetar “no Internet” (docs 35/37). Todo el enrutamiento se hace en el cliente usando los datos predescargados.

# Permisos legales y ODbL  
Los datos OSM están bajo ODbL 1.0. Según ODbL, el resultado de una ruta (distancias, tiempos, costos) se considera **“obra producida”** (Produced Work) y *no* requiere compartir datos bajo ODbL. Sin embargo, si se “publica” el resultado (por ej. PDF de ruta o informe) se debe atribuir la fuente OSM. Si se guardaran las geometrías de ruta o extrae parte sustancial de la base, eso sería un **Derivate Database** sujeto a ODbL. Por tanto, la solución recomendada **no almacena permanentemente las geometrías originales**: solo registra valores numéricos (km, minutos, costos) que son producción. Se debe incluir atribución “© OpenStreetMap” o similar en el interfaz o documentos. 

# Compatibilidad Android, Web e iOS  
- **Android (Capacitor 8)**: factible con GraphHopper Java. Se incluiría la librería GraphHopper (Java) en el proyecto. Un ejemplo es la demo oficial (antigua v1.0). Debe compilarse contra Java 11+ (Android admite Java 8+).  
- **Web (React)**: no existe versión JS moderna de GraphHopper, salvo el experimento TeaVM (GráphopperJS). Se podría usar para áreas pequeñas (ej. “tiles” de la ciudad) cargando datos en IndexedDB, pero no hay un producto pulido. Como alternativa parcial, el web puede no ofrecer rutas offline completas, o usar un servidor local de desarrollo. Sin embargo, para cumplir $0 sin SLA, lo más alineado es **usar la misma librería** de GraphHopper compilada a WebAssembly con GraalVM o TeaVM (proyecto propio), con carga progresiva de datos. Esta solución es experimental y tendría limitaciones de memoria (por ej. sólo zonas urbanas).  
- **iOS**: hay un fork de GraphHopper con demo iOS. En teoría se puede compilar la parte C++/Java (usando RoboVM/MOJITW) o usar codalab: se requiere configuración avanzada. 

# Arquitectura recomendada y procedimiento reproducible  

**Componentes**:  
- **Fuente de datos**: archivo OSM `chile-latest.osm.pbf` de Geofabrik (licencia ODbL).  
- **Motor de ruta**: GraphHopper (versión 5.x o 6.x en Java; lic. Apache-2.0). Se procesan los datos en un PC:  
   1. Descargar `chile-latest.osm.pbf`.  
   2. En una PC con Java 11+, ejecutar `graphhopper.sh import chile-latest.osm.pbf --build CH,fastest` para generar `graph-cache` (configurar `graph.dataaccess=RAM|MMAP` en config). Este paso crea los índices y Grafos.  
   3. Comprimir el resultado (`gh` folder) y empaquetar con la app.  

- **Cliente Android**: agregar dependencia GraphHopper Core (jar) en Gradle. Copiar el `graph-cache` al almacenamiento interno o assets. En el código, inicializar `GraphHopper hopper = new GraphHopper().forMobile(); hopper.load(graphFolder);` (forMobile habilita MMAP y threading internos). Para cada consulta:  
   - Obtener coordenadas (manualmente o vía input).  
   - Crear `GHRequest req = new GHRequest(lat1,lon1, lat2,lon2)`. Establecer `req.setProfile("truck")` o similar. Para varias paradas, usar múltiples puntos en `GHRequest`.  
   - Llamar `GHResponse res = hopper.route(req)`. Extraer `res.getDistance()`, `res.getTime()` y rutas alternativas (`res.getAll()` si se habilitó).  
   - Mostrar resultado en mapa (MapLibre GL usando tiles offline o vectoriales PMTiles) y en lista.  

- **Cliente Web (React)**: idealmente incorporar GraphHopper compilado a JavaScript/WebAssembly. Dado que no hay paquete oficial, se propone usar TeaVM o GraalVM para generar un bundle GHJS similar al de 2014. El procedimiento sería:  
   1. Compilar GraphHopper como librería JS con TeaVM (requiere seguir blog GH[36]).  
   2. Cargar un subconjunto de datos (p.ej. un “tile” PMTiles de parte de Chile) en IndexedDB.  
   3. Invocar el enrutador JavaScript con los puntos dados.  
   4. Mostrar resultados en la app web.  

  Esta vía requiere pruebas intensivas: por ejemplo, cargar datos de Santiago (~50MB) y medir latencia. No es trivial, pero no hay otra opción $0. Como prueba, existen demos offline de GH en navegador (Londres, 10x más lento en móvil antiguo). 

**Dependencias y licencias**: GraphHopper (Apache 2.0), MapLibre GL JS (BSD) para mapas, datos OSM (ODbL). Código propio bajo la licencia que corresponda al proyecto.  

**Limitaciones**:  
- Sin tráfico en tiempo real.  
- Cobertura depende de calidad de OSM en Chile.  
- Geocodificación bajo limitaciones del servicio OSM.  
- El web sin infraestructura de hosting tiene desafíos técnicos significativos; puede quedar como prototipo de navegador (incluso offline limitado).  

**Pasos de prueba (reproducible)**:  
1. En PC: importar `chile-latest.osm.pbf` con GraphHopper (usar los mismos comandos). Verificar tamaño de `graph-cache` resultante.  
2. En Android (p. ej. Galaxy S24 FE, y un dispositivo más modesto): desplegar la app con datos. Medir: tiempo de carga (`hopper.load(...)`), uso de RAM pico con MMAP, tiempo de cálculo de ruta estándar (p. ej. Santiago→Valparaíso).  
3. Validar resultados: comparar distancia/tiempo de GH contra datos conocidos o Google Maps (solo para chequeo, sin incorporarlos).  
4. Probar varias paradas: p.ej. Ruta A→B→C, verificar que GH respeta orden y suma tramos.  
5. Probar evitar peajes: elegir ruta que pase por peaje (p.ej. Ruta 5 con peaje) vs sin evitar. Ver diferencia en distancia.  
6. En web: cargar la versión JS/TeaVM en Chrome desktop y móvil. Probar con región limitada (ej. un sector de Santiago). Medir rapidez de enrutamiento y consumo de memoria del navegador.  
7. Modo avión: confirmar que, con internet apagado, la app Android calcula rutas correctamente (datos offline).  
8. Exportación de resultados: generar PDF/snapshot de ruta. Verificar inclusión de atribución OSM en pie de página. Confirmar que los km/minutos guardados concuerdan con cálculo (y recordar que es “Predicción” vs recorrido real GPS separado).  

Si en estas pruebas alguna restricción ($0) se incumple (por ejemplo, el navegador no logra correr GH offline usable), se deberá documentar el fallo y proponer mitigación: tal vez recortar área o requerir conexión solo para web. En ningún caso se debe habilitar servicios facturables en el producto final.  

**Citas:** herramientas y licencias, por ejemplo el uso de MMAP en GraphHopper, la política ODbL de “obra producida”, y la disponibilidad del PBF de Chile. Cada paso arriba puede realizarse con versiones fijas (GH 6.x, Geofabrik de la fecha de actualización) y guardando sumas de verificación de los datos.
