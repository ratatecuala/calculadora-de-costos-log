from pathlib import Path
import subprocess

verifier = Path('scripts/android-a1/verificar-bases.mjs')
def run(script, message, expected_code):
    result = subprocess.run(['node', str(script)], capture_output=True, text=True)
    assert result.returncode == expected_code and message in result.stdout + result.stderr, (message, result)
    print('Comprobado:', message)

run(verifier, '0 diferencia(s)', 0)
for name in ['src/shared/campo/huella.js', 'src/medicion/repositorio.ts', 'src/engine/rounding.ts']:
    path = Path(name)
    original = path.read_bytes()
    try:
        path.write_bytes(original + b'\n// Ensayo de congelacion\n')
        run(verifier, name, 1)
    finally:
        path.write_bytes(original)

empty = subprocess.check_output(['git', 'mktree'], input=b'').decode().strip()
for base in ['3dfd932835c6b91c370b389254e3375b48c1516b', '751b7184fcc7b1690514963ca3ff4d79a4cb3e6c']:
    for replacement, message in [(empty, 'Sin archivos cotejados'), ('0' * 40, 'Git no pudo comprobar')]:
        source = verifier.read_text()
        assert source.count(base) == 1
        # Copia efímera del verificador. Solo cambia el identificador de la base bajo prueba.
        test = Path('salida-android/verificar-referencia.mjs')
        test.write_text(source.replace(base, replacement))
        run(test, message, 1)
run(verifier, '0 diferencia(s)', 0)
