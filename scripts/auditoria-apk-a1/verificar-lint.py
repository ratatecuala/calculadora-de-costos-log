"""Coteja el grafo de lint de Gradle contra los bytes previamente corroborados por Maven."""
from pathlib import Path
import hashlib
import sys
import xml.etree.ElementTree as ET

repo, inventory = map(Path, sys.argv[1:])
lines = inventory.read_text().splitlines()
assert len(lines) > 1 and len(lines) == len(set(lines))
root_seen = False
for line in lines:
    group, module, version, filename, digest = line.split('\t')
    rel = Path(*group.split('.')) / module / version
    copies = [repo / origin / rel for origin in ('google','central')]
    matches = [p for p in copies if (p / filename).is_file() and (p / (module+'-'+version+'.pom')).is_file()]
    assert matches, (group, module, version, filename)
    for path in matches:
        artifact = path / filename
        pom = path / (module+'-'+version+'.pom')
        with artifact.open('rb') as stream: assert hashlib.file_digest(stream, 'sha256').hexdigest() == digest
        assert ET.parse(pom).getroot().tag.split('}')[-1] == 'project'
    if (group,module,version,filename) == ('com.android.tools.lint','lint-gradle','31.13.0','lint-gradle-31.13.0.jar'):
        root_seen = True
        print('lint-gradle:31.13.0 JAR SHA-256', digest, 'POM SHA-256',hashlib.sha256(pom.read_bytes()).hexdigest())
assert root_seen
print('Grafo de lint:',len(lines),'artefactos con POM y hash comprobados. Inventario SHA-256',hashlib.sha256(inventory.read_bytes()).hexdigest())
