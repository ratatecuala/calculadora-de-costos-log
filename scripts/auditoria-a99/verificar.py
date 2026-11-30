from collections import Counter
import json
from pathlib import Path
import sys

def read_rows(path):
    records = {}
    for row in Path(path).read_bytes().splitlines():
        case, value = row.split(b'\t', 1)
        if case in records:
            raise ValueError(f'ID duplicado: {case!r}')
        records[case] = value
    return records

old, new = map(read_rows, sys.argv[1:3])
assert len(old) == 12546 and list(old) == list(new)
counts = Counter()
for case in old:
    previous, current = json.loads(old[case]), json.loads(new[case])
    assert previous['ok'] is current['ok'], case
    counts['aceptados' if current['ok'] else 'rechazados'] += 1
    if old[case] != new[case]:
        assert not current['ok'] and set(previous) == set(current) == {'ok', 'rutas'}, case
        assert set(current['rutas']) < set(previous['rutas']), case
        counts['menos_rutas'] += 1
assert counts == {'aceptados': 1476, 'rechazados': 11070, 'menos_rutas': 99}, counts
print(dict(counts))
