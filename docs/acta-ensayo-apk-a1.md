# A1 · Acta del primer ensayo de compilación en GitHub

**Resultado del 30 de noviembre de 2026.** El empaquetado experimental se detuvo durante la fase Gradle. El proceso no alcanzó la entrega de la APK ni su inspección. A1 sigue pendiente. [Ejecución 46372729546](https://github.com/ratatecuala/calculadora-de-costos-log/actions/runs/46372729546) · [Registro del trabajo](https://github.com/ratatecuala/calculadora-de-costos-log/actions/runs/46372729546/job/141693097708).

| Elemento | Evidencia |
| --- | --- |
| Producto | Commit `1a4ea72deb2a621ad0f6069bdbf91c503818b55f`, árbol Git `ede85440d225c122f4bbbd9a8cad14dc7c2395c0`. El flujo obtuvo por separado el protocolo y el código de producto. |
| Protocolo ejecutado | [Commit d7d1a01](https://github.com/ratatecuala/calculadora-de-costos-log/tree/d7d1a01b8d950633eb129bb98888854fd341f6f8/scripts/auditoria-apk-a1). Un trabajo estándar Ubuntu 24.04 de GitHub en el repositorio público, intento 1. Inicio 04:18 y fin 04:23, hora de Santiago. |
| Entorno observado | Imagen 20261122.23.1, Node 22.23.5, npm 10.9.9, Temurin 21.0.13.1+2. Espacio inicial 90.114.224.128 bytes. |
| Entradas | Se cotejaron tres archivos de la plataforma Android 36 y siete de Build Tools 35.0.0 con los archivos distribuidos por Google. Coincidieron los SHA-256 publicados para el wrapper y la distribución de Gradle 8.14.3. Se verificaron los requisitos de origen e integridad del lockfile npm y se completó su instalación. |
| Maven y red | El repositorio temporal tenía 639 archivos al cerrar el aprovisionador. El trabajo comprobó que el espacio de red usado por el compilador solo tenía la interfaz de loopback y carecía de ruta externa. |
| Límite alcanzado | Se completaron las etapas web y sincronización de Capacitor. Gradle se detuvo en `:capacitor-android:extractDebugAnnotations` porque el repositorio ya sellado carecía de `com.android.tools.lint:lint-gradle:31.13.0`. |
| Verificación del binario | No hay APK entregada, SHA-256 de APK, firma verificada, manifiesto efectivo ni verificación binaria de permisos, backup, exportaciones o FileProvider. La clave debug temporal preparada antes de Gradle no acredita la firma de un archivo. |
| Descarte y privacidad | El paso de limpieza terminó correctamente, eliminó el directorio temporal, la clave y las cachés. La API de GitHub Actions devolvió cero artefactos de la ejecución. No se usó ningún equipo del propietario. |

## Corrección preparada para el aprovisionamiento

Se añadió a la rama de auditoría la resolución anticipada de la coordenada de lint y sus transitivas por la misma vía de cotejo de Maven. El ajuste solo afecta a la preparación del entorno desechable. El cierre de red durante la compilación se mantiene. La eficacia de la corrección queda pendiente de comprobar en un nuevo intento autorizado.

[Auditoría y alcance autorizado](https://github.com/ratatecuala/calculadora-de-costos-log/pull/67#issuecomment-7271459183) · [Condiciones de los runners estándar](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).
