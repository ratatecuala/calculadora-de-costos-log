#!/usr/bin/env bash
# Compila MainActivity.java y ControlAtras.java contra stubs mínimos y ejecuta PruebaAtras (JVM, sin Android SDK).
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd)
raiz=$(cd "$aqui/../../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
fuentes=$(find "$aqui/stubs" -name '*.java')
javac -encoding UTF-8 -d "$tmp" $fuentes \
  "$raiz/android/app/src/main/java/app/medicion/privada/ControlAtras.java" \
  "$raiz/android/app/src/main/java/app/medicion/privada/MainActivity.java" \
  "$aqui/PruebaAtras.java"
java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -cp "$tmp" PruebaAtras
