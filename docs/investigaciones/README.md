# Registro de investigaciones de la calculadora de costos de fletes

**Corte: 02-12-2026.** Archivo documental, separado del código. Repositorio público: no subir CSV de campo, cartolas, fotos personales, credenciales, APK, conversaciones privadas ni documentos con identificadores. No contratar servicios ni alterar autorizaciones existentes.

## Regla de continuidad

Por instrucción expresa del propietario del 02-12-2026, las investigaciones disponibles y las nuevas investigaciones que entregue o solicite deben quedar documentadas en GitHub, no únicamente en conversaciones. Registrar fecha, alcance, fuente o informe, hallazgos, limitaciones, estado de evidencia, dependencia y siguiente decisión. Reutilizar issues existentes; no duplicar investigaciones ya resueltas. Conservar versiones y advertir cuando una conclusión histórica se haya superado. La investigación no habilita programación, facturación, migraciones, flags, despliegues ni merge.

## Informes archivados

| Fecha | Informe | Dependencia / referencia | Siguiente problema que falta resolver |
|---|---|---|---|
| 16-11 | [Google Maps](2026-11-16-google-maps.md) | #9, #15, #19; [docs/11](../11-auditoria-google-maps.md), [docs/12](../12-alternativas-mapas.md), D-A4 en [docs/28](../28-snapshot-v3-procedencia.md) | Ruta real con presupuesto $0; licencias de persistencia, precio derivado e inferencia |
| 18-11 | [IVA](2026-11-18-iva-fletes.md) | #16, #37, A-51; [docs/16](../16-iva-cotizaciones.md), [docs/18](../18-encargo-deep-research-iva.md) | Selector final, base neta/total, redondeo y reproducibilidad; no confundir sin agregar IVA con exención |
| 26-11 | [Combustible CNE](2026-11-26-combustible-cne.md) | #20; [docs/04](../04-fuentes-de-datos.md), [docs/27](../27-consolidacion-fase-0.md) | Licencia específica de reutilización, token, cuotas, campos y prueba autenticada autorizada |
| 26-11 | [TAG y peajes](2026-11-26-tag-peajes.md) | #21, #10; [docs/30](../30-segunda-ronda-fase-0.md) | Catálogo versionado por sentido, categoría, vigencia y horario; licencia, redondeo, conciliación y pruebas reales |
| 26-11 | [Rendimiento y desgaste](2026-11-26-rendimiento-desgaste.md) | #12, #22, #46; [docs/33](../33-tercera-ronda-fase-0.md) | Validación independiente con intervalos reales; no inventar consumo ni multiplicadores; datos por versión |
| 26-11 | [Configuración vehicular y UX](2026-11-26-configuracion-vehiculos-ux.md) | #22, #46, #54, PR #57 | Catálogo piloto de hasta 15 versiones verificadas, sin patente obligatoria; fuentes y licencias |
| 30-11 | [Viabilidad móvil](2026-11-30-viabilidad-movil.md) | PR #66 y #69; A-101/A-102 | GPS explícito, offline, TAG, OCR local, permisos y distribución; respetar el contrato vigente |
| 02-12 | [Gasmy, MiCupo e intermediación](2026-12-02-gasmy-micupo-intermediacion.md) | #36, #43, PR #69 | Diferenciación por rentabilidad y cotización; adopción real tras lanzamiento; marketplace aún no autorizado |
| 02-12 | [Rutas OSM a costo $0](2026-12-02-rutas-osm-costo-cero.md) | #9, #15, #19, D-A4; PR #69 | [Revisión GPT](2026-12-02-rutas-osm-revision-gpt.md): hipótesis offline; geocodificación, compatibilidad, distribución y licencia pendientes |
| 02-12 | [C-2: carga y recursos](2026-12-02-c2-costos-segun-carga.md) | #44, #48, #47, #51, #12 | [Revisión GPT](2026-12-02-c2-revision-gpt.md): hipótesis útiles; fuentes, dimensiones, capacidades y seguridad pendientes |
| 02-12 | [Precios y competitividad](2026-12-02-precios-competitividad.md) | #43, PR #71 | [Revisión GPT](2026-12-02-precios-revision-gpt.md): corregir escenarios; anexo de 20 fuentes no recibido; no incorporar tarifas de referencia |
| 02-12 | [Privacidad y cumplimiento](2026-12-02-privacidad-cumplimiento.md) | #17, #69, #71 | [Revisión GPT](2026-12-02-privacidad-revision-gpt.md): vigencia 15-10-2027 confirmada; política, permisos, derechos y proveedores pendientes de validación por versión |

Las doce copias contienen el texto recuperable completo, sin imágenes de terceros ni marcadores de citas internos del chat. Los enlaces explícitos se preservan. En particular los informes móvil y Gasmy no traen URL para muchas referencias: quedan pendientes de recuperar de los originales. No son doce nuevas auditorías; no se verificó nuevamente cada fuente, cifra o vigencia. No se afirma que C-1/C-2 completos u otros encargos no recuperados estén archivados.

## Lectura actual frente a los informes históricos

- **Presupuesto:** $0 de cargos adicionales. Las franquicias gratuitas con facturación no son garantía de cero gasto. El proveedor real de rutas continúa bloqueado por D-A4 y autorizaciones específicas. Mantener alternativa manual.
- **IVA:** el informe del 18-11 aporta evidencia normativa; no activa reglas ni cambia A-51. Flete nacional generalmente afecto al 19%; no inferir exención por informalidad. Validar redondeo, casos particulares y forma del selector.
- **Privacidad:** el informe de configuración del 26-11 menciona 01-12-2026 para Ley 21.719; los informes TAG y rendimiento/desgaste citan Ley 21.855 y 15-10-2027. Contradicción resuelta por Ley 21.855, publicada 23-11-2026: vigencia 15-10-2027. Ver revisión de privacidad del 02-12; no relajar privacidad.
- **A1:** la investigación Gasmy no pudo consultar PR #67. No utilizarla para determinar estado técnico: el candidato original `1a4ea72` tiene compilaciones y evidencia privada; no aceptado. Codex auditó `9a0d505` con resultado desfavorable; Claude corrigió F01–F08 en `e91374a`, auditado favorablemente por Codex en fuente. F09 pendiente de Android; compilación pendiente de autorización y preflight. [Dictamen GPT](https://github.com/ratatecuala/calculadora-de-costos-log/pull/67#issuecomment-7352689948).
- **Modo Ruta:** [A-102](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7273256185) aprueba 30 días de recuperación rápida sin borrado automático; contrato 1.1.1. PR #69 permanece abierto. MR1 no autorizado.
- **Comercial:** el propietario indicó el 02-12 que no hará entrevistas previas y que evaluará la reacción al lanzamiento gratuito. Esto sustituye la propuesta de entrevistas como método comercial, no elimina las puertas de seguridad, calibración, privacidad y aprobación de publicación. No aprueba desarrollar marketplace, cobrar comisiones ni contratar marketing.

## Fuentes públicas de partida para recuperar referencias

Estos enlaces de navegación complementan el archivo; no sustituyen las citas exactas perdidas ni prueban por sí solos las conclusiones de cada informe.

- [Términos Google Maps Platform](https://cloud.google.com/maps-platform/terms) y [términos específicos](https://cloud.google.com/maps-platform/terms/maps-service-terms); [precios Mapbox](https://www.mapbox.com/pricing), [Directions](https://docs.mapbox.com/api/navigation/directions/).
- [API CNE](https://api.cne.cl/), [documentación](https://apidocs.cne.cl/); [tarifas MOP](https://concesiones.mop.gob.cl/peajes-y-porticos/), [capa geográfica MOP](https://rest-sit.mop.gob.cl/arcgis/rest/services/CCOP/ELEMENTOS/MapServer/9).
- [Consumo Vehicular](https://www.consumovehicular.cl/), [3CV](https://www.subtrans.gob.cl/3cv/homologacion-de-vehiculos-livianos-medianos-y-motocicletas/), [BCN Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520).
- [Arquitectura Android y fuentes técnicas, PR #66](https://github.com/ratatecuala/calculadora-de-costos-log/blob/655f6be78945b2438ab4aa24cf2999879c4e3ef4/docs/35-arquitectura-android.md), [contrato Modo Ruta, PR #69](https://github.com/ratatecuala/calculadora-de-costos-log/blob/caa49ce978fbb32a9d54bbe31382062782d3f063/docs/38-contrato-modo-ruta.md).

## Estado de la investigación de rutas (recibida, no aprobada)

Informe OSM recibido y archivado el 02-12. La revisión GPT identifica bloqueos técnicos y documentales; D-A4 permanece bloqueada. No asignar nuevos trabajos ni realizar ensayos mientras A1 esté en corrección. IVA debe retomar el informe existente, sin duplicarlo. TAG, CNE y catálogo deben avanzar mediante entregables concretos, no nuevas exploraciones genéricas.
