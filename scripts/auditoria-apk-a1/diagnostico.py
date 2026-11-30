"""Conservar únicamente diagnósticos estructurados. Evitar el volcado de registros privados."""
from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text(errors='replace')
for stage in ['1/4','2/4','3/4','4/4']:
    if stage in s: print('Etapa alcanzada',stage)
for token in ['Could not resolve','Could not find','Could not GET','Execution failed','error TS','Manifest merger failed','Resource linking failed','out of memory','No space left','SDK location not found','Permission denied','Unsupported class file','non-zero exit value']:
    if token.lower() in s.lower(): print('Diagnóstico:',token)
for task in re.findall(r"Execution failed for task '(:[A-Za-z0-9:_-]{1,120})'",s): print('Tarea con fallo:',task)
for location in re.findall(r'([\w/.-]+\.java):(\d+): error: (cannot find symbol|incompatible types|method does not override[^\n]{0,50})',s): print(Path(location[0]).name,location[1],location[2])
for module in re.findall(r'Could not find ([\w.-]+:[\w.-]+:[\w.+-]+)\.',s): print('Coordenada ausente:',module)
