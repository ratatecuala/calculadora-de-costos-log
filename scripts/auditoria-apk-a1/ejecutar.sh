#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
audit=$(cd "$(dirname "$0")" && pwd)
# Detectar fallos de sintaxis antes de preparar el entorno o generar la clave.
bash -n "$0"
PYTHONPYCACHEPREFIX="$RUNNER_TEMP/pycache-a1" python3 -m py_compile "$audit"/*.py
rm -rf -- "$RUNNER_TEMP/pycache-a1"

src="$GITHUB_WORKSPACE/producto"
base=/var/tmp/ensayo-a1
sudo install -d -m 755 "$base" "$base/tools" "$base/repo" "$base/dist"
sudo cp "$audit"/* "$base/tools/"
sudo chmod -R a+rX "$base/tools"
sudo useradd -m -d "$base/usuario" -s /bin/bash a1build
sudo install -d -o a1build -g a1build -m 700 "$base/trabajo"
sudo install -d -o runner -g runner -m 755 "$base/repo" "$base/dist"
sudo ip netns add a1
sudo ip -n a1 link set lo up
test -z "$(sudo ip -n a1 route show default)"
command -v socat >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y --no-install-recommends socat > /dev/null; }
NODEBIN=$(dirname "$(command -v node)")
java="$JAVA_HOME_21_X64"
common=(env -i "PATH=$NODEBIN:$java/bin:/usr/bin:/bin" "JAVA_HOME=$java" "ANDROID_HOME=$ANDROID_HOME" "HOME=$base/usuario" "GRADLE_USER_HOME=$base/trabajo/gradle" "ANDROID_USER_HOME=$base/usuario/.android" "npm_config_cache=$base/trabajo/npm" "npm_config_audit=false" "npm_config_fund=false" "LANG=C.UTF-8" "CANDIDATO=$CANDIDATO")
offline=(sudo ip netns exec a1 setpriv --reuid=a1build --regid=a1build --clear-groups --bounding-set=-all --no-new-privs)
limited=(sudo setpriv --reuid=a1build --regid=a1build --clear-groups --bounding-set=-all --no-new-privs)
test "$(git -C "$src" rev-parse HEAD)" = "$CANDIDATO"
test "$(git -C "$src" rev-parse 'HEAD^{tree}')" = 'ede85440d225c122f4bbbd9a8cad14dc7c2395c0'
test -z "$(git -C "$src" status --porcelain)"
test "$(git -C "$src" ls-files -s android/gradlew | cut -d' ' -f1)" = 100755

sudo cp -a "$src" "$base/trabajo/producto"
sudo chown -R a1build:a1build "$base/trabajo/producto"
p="$base/trabajo/producto"
free=$(df -PB1 "$base" | awk 'NR==2{print $4}')
test "$free" -ge 6442450944
echo "Candidato $CANDIDATO; imagen $ImageOS / $ImageVersion; disco inicial $free bytes"
node --version
"$java/bin/java" -version
python3 "$audit/sdk.py"
(
  cd "$src/android"
  echo '7d3a4ac4de1c32b59bc6a4eb8ecb8e612ccd0cf1ae1e99f66902da64df296172  gradle/wrapper/gradle-wrapper.jar' | sha256sum -c -
)
zip="$base/dist/gradle-8.14.3-all.zip"
curl -fsSL --retry 2 --max-time 180 'https://services.gradle.org/distributions/gradle-8.14.3-all.zip' -o "$zip"
echo "ed1a8d686605fd7c23bdf62c7fc7add1c5b23b2bbc3721e661934ef4a4911d7c  $zip" | sha256sum -c -
chmod 444 "$zip"
# Preparar paquetes npm sin ejecutar scripts. La instalación definitiva usa el caché aislado.
python3 - "$src/package-lock.json" <<'PY'
import json,sys
from urllib.parse import urlparse
items=json.load(open(sys.argv[1]))['packages']
for path,p in items.items():
    if not path or p.get('link'): continue
    assert urlparse(p['resolved']).hostname=='registry.npmjs.org' and p['integrity'].startswith('sha512-'), path
print('Lockfile npm verificado',len(items)-1,'entradas')
PY
"${limited[@]}" "${common[@]}" bash -c 'cd "$1"; npm ci --ignore-scripts --no-audit --no-fund >/dev/null' _ "$p"
"${offline[@]}" "${common[@]}" bash -c '
set -eu
cd "$1"
npm ci --offline --no-audit --no-fund >/dev/null
npm run android:bases >/dev/null
VITE_FF_MEDICION=1 VITE_ENSAYO_A89=1 ./node_modules/.bin/vite build --config vite.medicion.config.ts >/dev/null
./node_modules/.bin/cap sync android >/dev/null
key=$(node -e "const h=require(\"node:crypto\").createHash(\"md5\").update(\"https://services.gradle.org/distributions/gradle-8.14.3-all.zip\").digest(\"hex\");console.log(BigInt(\"0x\"+h).toString(36))")
dest="$GRADLE_USER_HOME/wrapper/dists/gradle-8.14.3-all/$key"
mkdir -p "$dest" "$GRADLE_USER_HOME/init.d" "$ANDROID_USER_HOME"
cp "$2/dist/gradle-8.14.3-all.zip" "$dest/"
cp "$2/tools/repos.gradle" "$GRADLE_USER_HOME/init.d/ensayo.gradle"
printf "%s\n" "org.gradle.workers.max=2" "org.gradle.caching=false" "org.gradle.daemon=false" "org.gradle.vfs.watch=false" "android.builder.sdkDownload=false" > "$GRADLE_USER_HOME/gradle.properties"
' _ "$p" "$base"
sock="$base/repo/aprovisionar.sock"
python3 "$audit/maven.py" "$sock" "$base/repo" >"$RUNNER_TEMP/maven.log" 2>&1 & proxy=$!
trap 'kill "$proxy" 2>/dev/null || true' EXIT
for i in {1..30}; do [[ -S "$sock" ]] && break; sleep 1; done
test -S "$sock"
sudo ip netns exec a1 socat TCP-LISTEN:18767,bind=127.0.0.1,reuseaddr,fork UNIX-CONNECT:"$sock" & bridge=$!
if ! "${offline[@]}" "${common[@]}" A1_PREPARAR=1 A1_INVENTARIO="$base/trabajo/lint-origen.tsv" bash -ec 'cd "$1/android"; ./gradlew --no-daemon --console=plain assembleDebug --dry-run; ./gradlew --no-daemon --console=plain aprovisionarDebugA1' _ "$p" >"$RUNNER_TEMP/preparar.log" 2>&1; then
  grep -E '(FALLO repositorio|FALLO cotejo)' "$RUNNER_TEMP/maven.log" | tail -8 || true
  grep -E '(What went wrong|^>|^ +>|^e:|Could not|not found|Reason:)' "$RUNNER_TEMP/preparar.log" | tail -22 || true
  exit 1
fi
sudo python3 "$audit/verificar-lint.py" "$base/repo" "$base/trabajo/lint-origen.tsv"
grep '^A1_GRAFO ' "$RUNNER_TEMP/preparar.log"
kill "$proxy"; wait "$proxy" || true; trap - EXIT
sudo rm -f "$sock"
sudo kill "$bridge" 2>/dev/null || true
# Sin proxy exterior. Los únicos archivos disponibles son los ya corroborados.
sudo chmod -R a+rX "$base/repo"
sudo ip netns exec a1 setpriv --reuid=nobody --regid=nogroup --clear-groups --bounding-set=-all --no-new-privs python3 -m http.server 18768 --bind 127.0.0.1 --directory "$base/repo" >/dev/null 2>&1 & static=$!
# Mantener las mismas URLs Maven para reutilizar metadatos bajo la identidad original.
sleep 1
sudo ip netns exec a1 curl -fsS --max-time 3 http://127.0.0.1:18768/central/ >/dev/null
test -z "$(sudo ip -n a1 route)"
test "$(sudo ip -n a1 -o link show | wc -l)" -eq 1
# Repetir la resolución contra el repositorio estático con un caché Gradle nuevo.
# El wrapper y el init script ya verificados son las únicas entradas que se copian.
"${offline[@]}" "${common[@]}" bash -ec '
  prev="$GRADLE_USER_HOME"
  export GRADLE_USER_HOME="$HOME/gradle-sellado"
  mkdir -p "$GRADLE_USER_HOME"
  cp -a "$prev/wrapper" "$prev/init.d" "$prev/gradle.properties" "$GRADLE_USER_HOME/"
  cd "$1/android"
  export A1_INVENTARIO="$2/trabajo/lint-sellado.tsv"
  ./gradlew --no-daemon --console=plain --project-cache-dir "$HOME/proyecto-sellado" assembleDebug --dry-run
  ./gradlew --no-daemon --console=plain --project-cache-dir "$HOME/proyecto-sellado" aprovisionarDebugA1
' _ "$p" "$base" >"$RUNNER_TEMP/sellado.log" 2>&1 || {
  python3 "$audit/diagnostico.py" "$RUNNER_TEMP/sellado.log" "$src"
  exit 1
}
grep '^A1_GRAFO ' "$RUNNER_TEMP/sellado.log"
sudo cmp "$base/trabajo/lint-origen.tsv" "$base/trabajo/lint-sellado.tsv"
sudo python3 "$audit/verificar-lint.py" "$base/repo" "$base/trabajo/lint-sellado.tsv"
common+=("GRADLE_USER_HOME=$base/usuario/gradle-sellado")
echo 'Resolución con caché nuevo y repositorio sellado conforme.'
count=$(find "$base/repo" -type f ! -name '*.ausente' | wc -l)
echo "Aprovisionamiento terminado. Archivos Maven disponibles: $count. Solo loopback."
test "$(df -PB1 "$base" | awk 'NR==2{print $4}')" -ge 3221225472
"${offline[@]}" "${common[@]}" bash -c '
set -eu
cd "$1"
test -z "$(git status --porcelain)"
keytool -genkeypair -keystore "$ANDROID_USER_HOME/debug.keystore" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 30 -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
keytool -exportcert -keystore "$ANDROID_USER_HOME/debug.keystore" -storepass android -alias androiddebugkey -file "$HOME/debug.der" >/dev/null 2>&1
' _ "$p"
sudo cp "$base/usuario/debug.der" "$RUNNER_TEMP/public.der"
# Un solo intento real. No exponer la salida del compilador a los logs públicos.
echo "Inicio del segundo ensayo autorizado: una compilación con solo loopback"
if ! "${offline[@]}" "${common[@]}" bash -c 'cd "$1"; npm run android:apk' _ "$p" > "$RUNNER_TEMP/compilar.log" 2>&1; then
  python3 "$audit/diagnostico.py" "$RUNNER_TEMP/compilar.log" "$src"
  exit 1
fi
# Registrar de forma independiente el resultado del empaquetado antes del inspector.
"${offline[@]}" "${common[@]}" bash -ec '
  apk="$1/salida-android/medicion-a1-debug.apk"
  packaged="$1/android/app/build/outputs/apk/debug/app-debug.apk"
  cmp -s "$apk" "$packaged"
  printf "APK generada. Bytes: %s. SHA-256: " "$(stat -c %s "$apk")"
  sha256sum "$apk" | cut -d" " -f1
  "$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose --print-certs "$apk" >"$HOME/firma.txt"
  expected=$(sha256sum "$HOME/debug.der" | cut -d" " -f1)
  grep -Fqx "Signer #1 certificate SHA-256 digest: $expected" "$HOME/firma.txt"
  echo "Firma comprobada. Certificado SHA-256: $expected"
' _ "$p"
sudo cp "$RUNNER_TEMP/public.der" "$base/dist/public.der"
sudo chmod 444 "$base/dist/public.der"
"${offline[@]}" "${common[@]}" python3 "$base/tools/inspeccionar.py" "$p" "$ANDROID_HOME" "$base/dist/public.der"
