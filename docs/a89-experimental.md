# A-89 · Implementación experimental para auditoría

Base comercial #34 en `a37243d`. El propietario autorizó esta implementación aislada el 29 de noviembre de 2026 (Chile). La [coordinación con Claude](https://github.com/ratatecuala/calculadora-de-costos-log/issues/43#issuecomment-7265235565) delimita las ramas. El plan y los casos de #61 se mantienen en [la carpeta de aceptación](casos-dorados-a89/plan-implementacion.md).

Una sesión nueva de ensayo utiliza la modalidad simplificada. La detallada incorpora los fijos. La cobertura identifica los ceros iniciales, declarados y comprobados, los desconocidos, lo que no aplica y las exclusiones. La sesión conserva datos al cambiar de modalidad y solicita reconfirmar el precio. El tipo de modalidad se importa del mismo archivo de tipos de #55 (89c9139). El historial lee las versiones previas en su forma original. Las emisiones experimentales locales sin integración de carga usan v4. El cliente recibe el documento con su lista de campos permitidos. La activación en el build exige `VITE_FF_MODALIDADES_A89=1`. Los despliegues y cambios de base de datos quedan fuera de esta ronda.

## Redondeo y alcance

Las filas de #59 usan combustible de $5.023 y desgaste de $1.779 ya cuantizados. Para el recorrido de 57,4 km, combustible a $1.050/L y rendimiento de 12 km/L, los importes internos son $5.022,5 y $1.779,4 con desgaste de $31/km. El saldo después de desembolsos se presenta a $30.778 con esas entradas, y a $30.777 con las partidas enteras de #59. Las dos convenciones de entrada están cubiertas por pruebas separadas. El camino A-89 conserva aritmética racional hasta la presentación: piso para cotas inferiores, techo para superiores y techo al múltiplo de $1.000 para el sugerido. La pérdida conserva su signo.

## Reproducir en ambiente local

1. Instalar las dependencias fijadas de Node 22 con `npm ci`. Ejecutar `npm test` y `npm run build` con las flags por defecto.
2. Ejecutar `python3 docs/casos-dorados-a89/verificar.py`, `python3 docs/casos-dorados-a89/test_aceptar.py` y `python3 docs/casos-dorados-a89/aceptar.py scripts/aceptacion-a89/producto.mjs`. El adaptador lee estímulos y llama al motor, al lector real y a la sesión. Python compara la captura con #59.
3. El workflow `.github/workflows/a89-experimental.yml` ensaya la interfaz en ambos modos, historial v1–v3, emisión v4 y las regresiones de navegador con datos ficticios y servidores locales. Las pruebas sintéticas acreditan coherencia del producto. La medición de precisión económica requiere evidencia independiente de campo.
