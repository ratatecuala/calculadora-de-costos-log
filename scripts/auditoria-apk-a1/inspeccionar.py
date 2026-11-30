"""Inspección del APK terminado con herramientas SDK alojadas y cotejo con el árbol fijo."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

root, sdk, cert = map(Path, sys.argv[1:4])
apk = root / 'salida-android/medicion-a1-debug.apk'
def run(*args):
    return subprocess.check_output([str(v) for v in args], text=True, stderr=subprocess.DEVNULL)
def digest(p):
    with p.open('rb') as src: return hashlib.file_digest(src,'sha256').hexdigest()
def check(condition, name):
    if not condition: errors.append(name)
errors = []
build = sdk / 'build-tools/35.0.0'
analyzers = sorted((sdk/'cmdline-tools').glob('*/bin/apkanalyzer'))
analyzer = next((p for p in analyzers if 'latest' in p.parts), analyzers[-1])
name = 'app.medicion.privada'
android = '{http://schemas.android.com/apk/res/android}'
def attr(node,key): return node.get(android+key,'')
sha = digest(apk)
record = json.loads(apk.with_suffix('.json').read_text())
print('APK',sha,'bytes',apk.stat().st_size,flush=True)
check(sha == record['sha256'] == digest(root/'android/app/build/outputs/apk/debug/app-debug.apk'), 'Huellas de APK')
check(record['commit']==os.environ['CANDIDATO'] and record['arbolConCambiosLocales'] is False,'Identidad del árbol en JSON')
with ZipFile(apk) as z:
    names = z.namelist()
    check(z.testzip() is None and len(names)==len(set(names)), 'Integridad ZIP')
    check('classes.dex' in names and 'AndroidManifest.xml' in names and 'assets/public/ensayo-a89.html' in names,'DEX y activos A1')
    check(not any(n.lower().endswith(('.keystore','.jks','.p12','.pem','.key')) for n in names),'Material de clave empaquetado')
certout = run(build/'apksigner','verify','--verbose','--print-certs',apk)
hashes = re.findall(r'^Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})$',certout,re.M)
schemes = re.findall(r'^Verified using (v[23](?:\.\d+)? scheme).*?: true',certout,re.M)
print('Certificado SHA-256',hashes,'esquemas verificados',schemes,flush=True)
check(hashes==[digest(cert)] and bool(schemes),'Firma debug de la identidad efímera esperada')
def xml_desde_aapt(path):
    # Segundo decodificador oficial para versiones de apkanalyzer con diferencias de formato.
    stack = []
    first = None
    for line in run(build/'aapt2','dump','xmltree',apk,'--file',path).splitlines():
        current = re.match(r'^(\s*)E: ([^\s(]+)',line)
        if current:
            level = len(current[1])
            while stack and stack[-1][0] >= level: stack.pop()
            element = ET.Element(current[2])
            if stack: stack[-1][1].append(element)
            else: first = element
            stack.append((level,element))
            continue
        attribute = re.match(r'^\s*A: (.+?)(?:\(0x[\da-fA-F]+\))?=(.*)
resources = run(build/'aapt2','dump','resources',apk)
ids = {i.lower(): n for i,n in re.findall(r'resource (0x[\da-fA-F]+) (?:[\w.]+:)?([\w.]+/[\w.]+)',resources)}
def resource(ref):
    if ref.startswith('@xml/'): return ref[1:]
    value = re.search(r'(?:0x|@)([\da-fA-F]{8})
    return ids.get('0x'+value[1].lower(),'') if value else ''
def xml_resource(n):
    return read_xml('res/xml/'+n+'.xml')
def shape(e):
    return (e.tag, sorted(e.attrib.items()), sorted(shape(c) for c in e))
app = m.find('application')
uses = m.find('uses-sdk')
perms = sorted(attr(p,'name') for p in m if p.tag.startswith('uses-permission'))
allowed = name+'.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
print('Manifiesto',m.get('package'),attr(uses,'minSdkVersion'),attr(uses,'targetSdkVersion'),'debuggable',attr(app,'debuggable'),'allowBackup',attr(app,'allowBackup'),'permisos',perms,flush=True)
check(m.get('package')==name and attr(uses,'minSdkVersion')=='33' and attr(uses,'targetSdkVersion')=='36' and attr(app,'debuggable')=='true','Identidad, SDK y debug')
check(set(perms)<= {allowed},'Permisos efectivos inesperados')
if allowed in perms:
    check(any(attr(p,'name')==allowed and attr(p,'protectionLevel') in ('signature','0x00000002','0x2','2') for p in m.findall('permission')),'Permiso interno de firma')
exported = []
for c in app:
    if c.tag not in ('activity','activity-alias','receiver','service','provider'): continue
    n = attr(c,'name')
    e = attr(c,'exported')
    check(bool(e) or not c.findall('intent-filter'), 'Exportación ambigua '+n)
    if e=='true':
        exported.append((c.tag,n,attr(c,'permission')))
        if c.tag=='activity' and n in (name+'.MainActivity','.MainActivity'):
            check(any({attr(x,'name') for x in fl.findall('action')}=={'android.intent.action.MAIN'} and {attr(x,'name') for x in fl.findall('category')}=={'android.intent.category.LAUNCHER'} for fl in c.findall('intent-filter')), 'Lanzador')
        else:
            check(c.tag=='receiver' and n=='androidx.profileinstaller.ProfileInstallReceiver' and attr(c,'permission')=='android.permission.DUMP','Componente exportado '+n)
print('Componentes exportados',exported,flush=True)
check(sum(t=='activity' and n in (name+'.MainActivity','.MainActivity') for t,n,_ in exported)==1,'Una actividad de entrada')
providers=[p for p in app.findall('provider') if attr(p,'name')=='androidx.core.content.FileProvider']
check(len(providers)==1,'FileProvider único')
if providers:
    p=providers[0]
    print('FileProvider',attr(p,'authorities'),'exportado',attr(p,'exported'),'concesión por URI',attr(p,'grantUriPermissions'),flush=True)
    check(attr(p,'authorities')==name+'.fileprovider' and attr(p,'exported')=='false' and attr(p,'grantUriPermissions')=='true','Autoridad y acceso de FileProvider')
    check(any(attr(x,'name')=='android.support.FILE_PROVIDER_PATHS' and resource(attr(x,'resource'))=='xml/file_paths' for x in p.findall('meta-data')),'Enlace a las rutas')
check(attr(app,'allowBackup')=='false' and resource(attr(app,'fullBackupContent'))=='xml/reglas_respaldo' and resource(attr(app,'dataExtractionRules'))=='xml/reglas_extraccion','Enlaces y política de backup')
for n in ('file_paths','reglas_respaldo','reglas_extraccion'):
    actual=xml_resource(n)
    check(shape(actual)==shape(ET.parse(root/('android/app/src/main/res/xml/'+n+'.xml')).getroot()),'Recurso efectivo '+n)
    print(n,ET.tostring(actual,encoding='unicode').strip(),flush=True)
print('Referencias de copia',attr(app,'fullBackupContent'),attr(app,'dataExtractionRules'),flush=True)
print('Resultado de inspección:',errors or 'conforme',flush=True)
if errors: sys.exit(1)
,line)
        if attribute and stack:
            k,v = attribute.groups()
            k = k.replace('http://schemas.android.com/apk/res/android:',android).replace('android:',android)
            if v.startswith('"'):
                v = v.split('"',2)[1]
            else:
                v = v.split(' ',1)[0]
            stack[-1][1].set(k, v)
    if first is None: raise ValueError('AAPT2 no pudo leer '+path)
    return first

def read_xml(path):
    cmd = ['manifest','print'] if path=='AndroidManifest.xml' else ['resources','xml','--file',path]
    try:
        return ET.fromstring(run(analyzer,*cmd,apk))
    except (subprocess.CalledProcessError, ET.ParseError):
        print('Lectura efectiva con aapt2:',path)
        return xml_desde_aapt(path)

m = read_xml('AndroidManifest.xml')
resources = run(build/'aapt2','dump','resources',apk)
ids = {i.lower(): n for i,n in re.findall(r'resource (0x[\da-fA-F]+) (?:[\w.]+:)?([\w.]+/[\w.]+)',resources)}
def resource(ref):
    if ref.startswith('@xml/'): return ref[1:]
    value = re.search(r'0x[\da-fA-F]+',ref)
    return ids.get(value[0].lower(),'') if value else ''
def xml_resource(n):
    return ET.fromstring(run(analyzer,'resources','xml','--file','res/xml/'+n+'.xml',apk))
def shape(e):
    return (e.tag, sorted(e.attrib.items()), sorted(shape(c) for c in e))
app = m.find('application')
uses = m.find('uses-sdk')
perms = sorted(attr(p,'name') for p in m if p.tag.startswith('uses-permission'))
allowed = name+'.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
print('Manifiesto',m.get('package'),attr(uses,'minSdkVersion'),attr(uses,'targetSdkVersion'),'debuggable',attr(app,'debuggable'),'allowBackup',attr(app,'allowBackup'),'permisos',perms,flush=True)
check(m.get('package')==name and attr(uses,'minSdkVersion')=='33' and attr(uses,'targetSdkVersion')=='36' and attr(app,'debuggable')=='true','Identidad, SDK y debug')
check(set(perms)<= {allowed},'Permisos efectivos inesperados')
if allowed in perms:
    check(any(attr(p,'name')==allowed and attr(p,'protectionLevel') in ('signature','0x00000002','0x2','2') for p in m.findall('permission')),'Permiso interno de firma')
exported = []
for c in app:
    if c.tag not in ('activity','activity-alias','receiver','service','provider'): continue
    n = attr(c,'name')
    e = attr(c,'exported')
    check(bool(e) or not c.findall('intent-filter'), 'Exportación ambigua '+n)
    if e=='true':
        exported.append((c.tag,n,attr(c,'permission')))
        if c.tag=='activity' and n in (name+'.MainActivity','.MainActivity'):
            check(any({attr(x,'name') for x in fl.findall('action')}=={'android.intent.action.MAIN'} and {attr(x,'name') for x in fl.findall('category')}=={'android.intent.category.LAUNCHER'} for fl in c.findall('intent-filter')), 'Lanzador')
        else:
            check(c.tag=='receiver' and n=='androidx.profileinstaller.ProfileInstallReceiver' and attr(c,'permission')=='android.permission.DUMP','Componente exportado '+n)
print('Componentes exportados',exported,flush=True)
check(sum(t=='activity' and n in (name+'.MainActivity','.MainActivity') for t,n,_ in exported)==1,'Una actividad de entrada')
providers=[p for p in app.findall('provider') if attr(p,'name')=='androidx.core.content.FileProvider']
check(len(providers)==1,'FileProvider único')
if providers:
    p=providers[0]
    check(attr(p,'authorities')==name+'.fileprovider' and attr(p,'exported')=='false' and attr(p,'grantUriPermissions')=='true','Autoridad y acceso de FileProvider')
    check(any(attr(x,'name')=='android.support.FILE_PROVIDER_PATHS' and resource(attr(x,'resource'))=='xml/file_paths' for x in p.findall('meta-data')),'Enlace a las rutas')
check(attr(app,'allowBackup')=='false' and resource(attr(app,'fullBackupContent'))=='xml/reglas_respaldo' and resource(attr(app,'dataExtractionRules'))=='xml/reglas_extraccion','Enlaces y política de backup')
for n in ('file_paths','reglas_respaldo','reglas_extraccion'):
    actual=xml_resource(n)
    check(shape(actual)==shape(ET.parse(root/('android/app/src/main/res/xml/'+n+'.xml')).getroot()),'Recurso efectivo '+n)
    print(n,ET.tostring(actual,encoding='unicode').strip(),flush=True)
print('Resultado de inspección:',errors or 'conforme',flush=True)
if errors: sys.exit(1)
,ref)
    return ids.get(value[0].lower(),'') if value else ''
def xml_resource(n):
    return read_xml('res/xml/'+n+'.xml')
def shape(e):
    return (e.tag, sorted(e.attrib.items()), sorted(shape(c) for c in e))
app = m.find('application')
uses = m.find('uses-sdk')
perms = sorted(attr(p,'name') for p in m if p.tag.startswith('uses-permission'))
allowed = name+'.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
print('Manifiesto',m.get('package'),attr(uses,'minSdkVersion'),attr(uses,'targetSdkVersion'),'debuggable',attr(app,'debuggable'),'allowBackup',attr(app,'allowBackup'),'permisos',perms,flush=True)
check(m.get('package')==name and attr(uses,'minSdkVersion')=='33' and attr(uses,'targetSdkVersion')=='36' and attr(app,'debuggable')=='true','Identidad, SDK y debug')
check(set(perms)<= {allowed},'Permisos efectivos inesperados')
if allowed in perms:
    check(any(attr(p,'name')==allowed and attr(p,'protectionLevel') in ('signature','0x00000002','0x2','2') for p in m.findall('permission')),'Permiso interno de firma')
exported = []
for c in app:
    if c.tag not in ('activity','activity-alias','receiver','service','provider'): continue
    n = attr(c,'name')
    e = attr(c,'exported')
    check(bool(e) or not c.findall('intent-filter'), 'Exportación ambigua '+n)
    if e=='true':
        exported.append((c.tag,n,attr(c,'permission')))
        if c.tag=='activity' and n in (name+'.MainActivity','.MainActivity'):
            check(any({attr(x,'name') for x in fl.findall('action')}=={'android.intent.action.MAIN'} and {attr(x,'name') for x in fl.findall('category')}=={'android.intent.category.LAUNCHER'} for fl in c.findall('intent-filter')), 'Lanzador')
        else:
            check(c.tag=='receiver' and n=='androidx.profileinstaller.ProfileInstallReceiver' and attr(c,'permission')=='android.permission.DUMP','Componente exportado '+n)
print('Componentes exportados',exported,flush=True)
check(sum(t=='activity' and n in (name+'.MainActivity','.MainActivity') for t,n,_ in exported)==1,'Una actividad de entrada')
providers=[p for p in app.findall('provider') if attr(p,'name')=='androidx.core.content.FileProvider']
check(len(providers)==1,'FileProvider único')
if providers:
    p=providers[0]
    check(attr(p,'authorities')==name+'.fileprovider' and attr(p,'exported')=='false' and attr(p,'grantUriPermissions')=='true','Autoridad y acceso de FileProvider')
    check(any(attr(x,'name')=='android.support.FILE_PROVIDER_PATHS' and resource(attr(x,'resource'))=='xml/file_paths' for x in p.findall('meta-data')),'Enlace a las rutas')
check(attr(app,'allowBackup')=='false' and resource(attr(app,'fullBackupContent'))=='xml/reglas_respaldo' and resource(attr(app,'dataExtractionRules'))=='xml/reglas_extraccion','Enlaces y política de backup')
for n in ('file_paths','reglas_respaldo','reglas_extraccion'):
    actual=xml_resource(n)
    check(shape(actual)==shape(ET.parse(root/('android/app/src/main/res/xml/'+n+'.xml')).getroot()),'Recurso efectivo '+n)
    print(n,ET.tostring(actual,encoding='unicode').strip(),flush=True)
print('Resultado de inspección:',errors or 'conforme',flush=True)
if errors: sys.exit(1)
,line)
        if attribute and stack:
            k,v = attribute.groups()
            k = k.replace('http://schemas.android.com/apk/res/android:',android).replace('android:',android)
            if v.startswith('"'):
                v = v.split('"',2)[1]
            else:
                v = v.split(' ',1)[0]
            stack[-1][1].set(k, v)
    if first is None: raise ValueError('AAPT2 no pudo leer '+path)
    return first

def read_xml(path):
    cmd = ['manifest','print'] if path=='AndroidManifest.xml' else ['resources','xml','--file',path]
    try:
        return ET.fromstring(run(analyzer,*cmd,apk))
    except (subprocess.CalledProcessError, ET.ParseError):
        print('Lectura efectiva con aapt2:',path)
        return xml_desde_aapt(path)

m = read_xml('AndroidManifest.xml')
resources = run(build/'aapt2','dump','resources',apk)
ids = {i.lower(): n for i,n in re.findall(r'resource (0x[\da-fA-F]+) (?:[\w.]+:)?([\w.]+/[\w.]+)',resources)}
def resource(ref):
    if ref.startswith('@xml/'): return ref[1:]
    value = re.search(r'0x[\da-fA-F]+',ref)
    return ids.get(value[0].lower(),'') if value else ''
def xml_resource(n):
    return ET.fromstring(run(analyzer,'resources','xml','--file','res/xml/'+n+'.xml',apk))
def shape(e):
    return (e.tag, sorted(e.attrib.items()), sorted(shape(c) for c in e))
app = m.find('application')
uses = m.find('uses-sdk')
perms = sorted(attr(p,'name') for p in m if p.tag.startswith('uses-permission'))
allowed = name+'.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
print('Manifiesto',m.get('package'),attr(uses,'minSdkVersion'),attr(uses,'targetSdkVersion'),'debuggable',attr(app,'debuggable'),'allowBackup',attr(app,'allowBackup'),'permisos',perms,flush=True)
check(m.get('package')==name and attr(uses,'minSdkVersion')=='33' and attr(uses,'targetSdkVersion')=='36' and attr(app,'debuggable')=='true','Identidad, SDK y debug')
check(set(perms)<= {allowed},'Permisos efectivos inesperados')
if allowed in perms:
    check(any(attr(p,'name')==allowed and attr(p,'protectionLevel') in ('signature','0x00000002','0x2','2') for p in m.findall('permission')),'Permiso interno de firma')
exported = []
for c in app:
    if c.tag not in ('activity','activity-alias','receiver','service','provider'): continue
    n = attr(c,'name')
    e = attr(c,'exported')
    check(bool(e) or not c.findall('intent-filter'), 'Exportación ambigua '+n)
    if e=='true':
        exported.append((c.tag,n,attr(c,'permission')))
        if c.tag=='activity' and n in (name+'.MainActivity','.MainActivity'):
            check(any({attr(x,'name') for x in fl.findall('action')}=={'android.intent.action.MAIN'} and {attr(x,'name') for x in fl.findall('category')}=={'android.intent.category.LAUNCHER'} for fl in c.findall('intent-filter')), 'Lanzador')
        else:
            check(c.tag=='receiver' and n=='androidx.profileinstaller.ProfileInstallReceiver' and attr(c,'permission')=='android.permission.DUMP','Componente exportado '+n)
print('Componentes exportados',exported,flush=True)
check(sum(t=='activity' and n in (name+'.MainActivity','.MainActivity') for t,n,_ in exported)==1,'Una actividad de entrada')
providers=[p for p in app.findall('provider') if attr(p,'name')=='androidx.core.content.FileProvider']
check(len(providers)==1,'FileProvider único')
if providers:
    p=providers[0]
    check(attr(p,'authorities')==name+'.fileprovider' and attr(p,'exported')=='false' and attr(p,'grantUriPermissions')=='true','Autoridad y acceso de FileProvider')
    check(any(attr(x,'name')=='android.support.FILE_PROVIDER_PATHS' and resource(attr(x,'resource'))=='xml/file_paths' for x in p.findall('meta-data')),'Enlace a las rutas')
check(attr(app,'allowBackup')=='false' and resource(attr(app,'fullBackupContent'))=='xml/reglas_respaldo' and resource(attr(app,'dataExtractionRules'))=='xml/reglas_extraccion','Enlaces y política de backup')
for n in ('file_paths','reglas_respaldo','reglas_extraccion'):
    actual=xml_resource(n)
    check(shape(actual)==shape(ET.parse(root/('android/app/src/main/res/xml/'+n+'.xml')).getroot()),'Recurso efectivo '+n)
    print(n,ET.tostring(actual,encoding='unicode').strip(),flush=True)
print('Resultado de inspección:',errors or 'conforme',flush=True)
if errors: sys.exit(1)
