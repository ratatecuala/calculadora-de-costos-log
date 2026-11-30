"""Verificación del APK en entradas protegidas. Cada resultado se informa por separado."""
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import struct
import sys
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile

PACKAGE = 'app.medicion.privada'
INTERNAL = PACKAGE + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
NS = '{http://schemas.android.com/apk/res/android}'
RULES = ('file_paths', 'reglas_respaldo', 'reglas_extraccion')

def command(*argv):
    return subprocess.check_output(list(map(str, argv)), stderr=subprocess.PIPE, text=True, timeout=90)

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def normal_xml(e):
    return e.tag, sorted(e.attrib.items()), sorted(normal_xml(c) for c in e)

def reference(value, ids):
    if value.startswith('@xml/'):
        return value[1:]
    m = re.fullmatch(r'@(?:ref/)?(?:0x)?([0-9a-fA-F]{8})', value)
    if m:
        return ids.get(int(m[1], 16))
    m = re.fullmatch(r'@(?:ref/)?([0-9]+)', value)
    return ids.get(int(m[1])) if m else None

def attr(e, k):
    return e.get(NS + k, '')

def used_permissions(manifest):
    return sorted(attr(node, 'name') for node in manifest if node.tag.startswith('uses-permission'))

def permissions_policy(manifest):
    used = used_permissions(manifest)
    require(set(used) <= {INTERNAL}, 'permiso inesperado')
    if INTERNAL in used:
        defs = [p for p in manifest.findall('permission') if attr(p,'name') == INTERNAL]
        require(len(defs)==1 and attr(defs[0],'protectionLevel') in ('signature','2','0x2','0x00000002'), 'nivel del permiso interno')
    return used

def identity(manifest):
    app = manifest.find('application')
    sdk = manifest.find('uses-sdk')
    result = [manifest.get('package'), attr(sdk,'minSdkVersion'), attr(sdk,'targetSdkVersion'), attr(app,'debuggable')]
    require(result == [PACKAGE, '33', '36', 'true'], 'identidad o SDK')
    return result

def components(manifest):
    exported = []
    launchers = 0
    for c in manifest.find('application'):
        if c.tag not in ('activity','activity-alias','provider','receiver','service'):
            continue
        name = attr(c,'name')
        state = attr(c,'exported')
        require(state in ('false','true') or (not state and not c.findall('intent-filter')), 'exportación implícita')
        if state != 'true':
            continue
        permission = attr(c,'permission')
        exported.append([c.tag,name,permission])
        if c.tag == 'activity' and name in ('.MainActivity',PACKAGE+'.MainActivity'):
            filters = c.findall('intent-filter')
            require(len(filters)==1 and [attr(x,'name') for x in filters[0].findall('action')]==['android.intent.action.MAIN']
                    and [attr(x,'name') for x in filters[0].findall('category')]==['android.intent.category.LAUNCHER']
                    and not filters[0].findall('data'), 'filtro del lanzador')
            launchers += 1
        else:
            require((c.tag,name,permission)==('receiver','androidx.profileinstaller.ProfileInstallReceiver','android.permission.DUMP'), 'componente exportado')
    require(launchers == 1,'lanzador único')
    return exported

def provider(manifest, ids):
    all_providers = manifest.findall('application/provider')
    pp = [p for p in all_providers if attr(p,'name')=='androidx.core.content.FileProvider']
    require(len(pp)==1,'FileProvider único')
    p = pp[0]
    authority = attr(p,'authorities')
    require(authority==PACKAGE+'.fileprovider' and attr(p,'exported')=='false' and attr(p,'grantUriPermissions')=='true','acceso FileProvider')
    md = [x for x in p.findall('meta-data') if attr(x,'name')=='android.support.FILE_PROVIDER_PATHS']
    require(len(md)==1 and reference(attr(md[0],'resource'),ids)=='xml/file_paths','referencia FileProvider')
    return [authority,'exported=false','grantUriPermissions=true','xml/file_paths']

def backup(manifest, ids):
    app = manifest.find('application')
    rules = [attr(app,'allowBackup'),reference(attr(app,'fullBackupContent'),ids),reference(attr(app,'dataExtractionRules'),ids)]
    require(rules==['false','xml/reglas_respaldo','xml/reglas_extraccion'],'configuración backup/D2D')
    return rules

def matching_rule(real, baseline):
    require(normal_xml(real)==normal_xml(baseline),'regla XML distinta del candidato')
    return [[node.tag,dict(node.attrib)] for node in real.iter()]

def expected_signature(text, cert):
    actual = re.findall(r'^Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})\s*$',text,re.M)
    schemes = re.findall(r'^Verified using (v[23](?:\.\d+)? scheme).*?: true\s*$',text,re.M)
    require([x.lower() for x in actual]==[digest(cert)] and schemes,'firma o certificado discordante')
    return {'certificado_sha256':actual[0].lower(),'esquemas':schemes}

def output_hashes(first,second):
    values = [digest(first),digest(second)]
    require(values[0]==values[1],'hash de las dos copias discordante')
    return values

def packed_xml(apk, path):
    """Leer el XML binario empaquetado sin depender de la notación de IDs del SDK."""
    with ZipFile(apk) as z:
        data=z.read(path)
    def u16(pos): return struct.unpack_from('<H',data,pos)[0]
    def u32(pos): return struct.unpack_from('<I',data,pos)[0]
    require(u16(0)==3 and u32(4)==len(data),'cabecera XML binaria')
    pos=u16(2)
    pool=[]
    stack=[]
    root=None
    while pos<len(data):
        kind,header,size=struct.unpack_from('<HHI',data,pos)
        require(8<=header<=size and pos+size<=len(data),'bloque XML binario')
        if kind==1:
            count,_,flags,start,_=struct.unpack_from('<5I',data,pos+8)
            for i in range(count):
                j=pos+start+u32(pos+header+4*i)
                if flags & 0x100:
                    j+=2 if data[j]&128 else 1
                    n=data[j]; j+=1
                    if n&128: n=((n&127)<<8)+data[j]; j+=1
                    pool.append(data[j:j+n].decode('utf-8'))
                else:
                    n=u16(j); j+=2
                    if n&32768: n=((n&32767)<<16)+u16(j); j+=2
                    pool.append(data[j:j+n*2].decode('utf-16le'))
        elif kind==0x102:
            ext=pos+header
            node=ET.Element(pool[u32(ext+4)])
            offset,stride,count=struct.unpack_from('<3H',data,ext+8)
            for i in range(count):
                j=ext+offset+i*stride
                ns,name,raw=struct.unpack_from('<III',data,j)
                t=data[j+15]; v=u32(j+16)
                k=pool[name] if ns==0xffffffff else '{'+pool[ns]+'}'+pool[name]
                if t==1: val='@ref/0x%08x'%v
                elif t==18: val='true' if v else 'false'
                elif t==3: val=pool[v]
                elif raw!=0xffffffff: val=pool[raw]
                else: val=str(v)
                node.set(k,val)
            if stack: stack[-1].append(node)
            else: root=node
            stack.append(node)
        elif kind==0x103:
            stack.pop()
        pos+=size
    require(root is not None and not stack,'árbol XML binario')
    return root

def inspect(folder, sdk, cert, refs, emit=True):
    build = sdk/'build-tools/35.0.0'
    analyzer = sdk/'cmdline-tools/latest/bin/apkanalyzer'
    if not analyzer.is_file():
        analyzer = sorted((sdk/'cmdline-tools').glob('*/bin/apkanalyzer'))[-1]
    apk = folder/'copia.apk'
    results = {}
    failures = {}
    def record(label, fn):
        try:
            results[label] = fn()
            if emit: print('EVIDENCIA',label,json.dumps(results[label],ensure_ascii=False),flush=True)
        except Exception as exc:
            reason = str(exc) if isinstance(exc,ValueError) else type(exc).__name__
            failures[label] = reason
            if emit: print('FALLO',label,reason,flush=True)

    record('sha256_copia', lambda: digest(apk))
    record('sha256_gradle', lambda: digest(folder/'gradle.apk'))
    record('bytes',lambda: apk.stat().st_size)
    record('dos_copias',lambda: output_hashes(apk, folder/'gradle.apk'))
    record('certificado_esperado_der',lambda: digest(cert))
    record('firma',lambda: expected_signature(command(build/'apksigner','verify','--verbose','--print-certs',apk),cert))
    def metadata():
        meta=json.loads((folder/'registro.json').read_text())
        require(meta['sha256']==results['sha256_copia'] and meta['commit']==os.environ['CANDIDATO'] and meta['arbolConCambiosLocales'] is False,'registro del compilador discordante')
        return [meta['commit'],meta['sha256']]
    record('registro_contrastado',metadata)

    def archive():
        with ZipFile(apk) as z:
            names=z.namelist()
            require(z.testzip() is None and len(names)==len(set(names)),'integridad ZIP')
            require({'classes.dex','AndroidManifest.xml','assets/public/ensayo-a89.html'}<=set(names),'contenido A1')
            require(not any(n.lower().endswith(('.keystore','.jks','.p12','.pem','.key')) for n in names),'clave empaquetada')
            return hashlib.sha256(z.read('AndroidManifest.xml')).hexdigest()
    record('sha256_manifiesto_binario',archive)
    def aapt_permissions():
        raw=command(build/'aapt','dump','permissions',apk)
        rows=[line.strip() for line in raw.splitlines() if line.lstrip().startswith('uses-permission')]
        result=[]
        for row in rows:
            m=re.search(r"(?:name=)?['\"]?([a-zA-Z][\w.]+)['\"]?(?:\s|$)",row.partition(':')[2].strip())
            require(m is not None,'formato de permiso aapt')
            result.append(m[1])
        return sorted(result)
    record('permisos_aapt',aapt_permissions)

    def manifest():
        return packed_xml(apk,'AndroidManifest.xml')
    def ids():
        raw=command(build/'aapt2','dump','resources',apk)
        return {int(i,16):n for i,n in re.findall(r'\bresource\s+(0x[0-9a-fA-F]+)\s+(?:[\w.]+:)?([\w.]+/[\w.]+)',raw)}
    from functools import lru_cache
    manifest=lru_cache(None)(manifest)
    ids=lru_cache(None)(ids)
    def sdk_manifest():
        rendered=ET.fromstring(command(analyzer,'manifest','print',apk))
        require(identity(rendered)==identity(manifest()) and used_permissions(rendered)==used_permissions(manifest()),'manifiesto SDK distinto')
        return {'identidad':identity(rendered),'permisos':used_permissions(rendered)}
    record('manifiesto_apkanalyzer',sdk_manifest)
    record('manifiesto_identidad',lambda: identity(manifest()))
    record('permisos_manifiesto',lambda: permissions_policy(manifest()))
    def both():
        require(results['permisos_aapt']==results['permisos_manifiesto'],'lecturas de permisos distintas')
        return True
    record('permisos_contrastados',both)
    record('exportados',lambda: components(manifest()))
    record('fileprovider',lambda: provider(manifest(),ids()))
    record('backup',lambda: backup(manifest(),ids()))
    record('recursos_aapt2',lambda: sorted(n for n in ids().values() if n in {'xml/'+x for x in RULES}))
    for n in RULES:
        def resource():
            path='res/xml/'+n+'.xml'
            xml=packed_xml(apk,path)
            tree=command(build/'aapt2','dump','xmltree',apk,'--file',path)
            require('E: '+xml.tag in tree,'XML efectivo distinto en AAPT2')
            return matching_rule(xml,ET.parse(refs/(n+'.xml')).getroot())
        record(n,resource)
    return results, failures

def fixtures(work, sdk, refs):
    build=sdk/'build-tools/35.0.0'
    folder=work/'fixture'
    folder.mkdir()
    res=work/'res'
    shutil.copytree(refs,res/'xml')
    assets=work/'assets'/'public'
    assets.mkdir(parents=True)
    (assets/'ensayo-a89.html').write_text('Prueba ficticia')
    dex=work/'dex'
    dex.mkdir()
    java=work/'Prueba.java'
    java.write_text('public final class Prueba {}')
    command('javac','--release','8','-d',dex,java)
    command(build/'d8','--min-api','33','--output',dex,dex/'Prueba.class')
    manifest_file=work/'AndroidManifest.xml'
    body="""<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="app.medicion.privada" android:versionCode="1" android:versionName="1">
    <uses-sdk android:minSdkVersion="33" android:targetSdkVersion="36"/>
    <permission android:name="app.medicion.privada.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" android:protectionLevel="signature"/>
    <uses-permission android:name="app.medicion.privada.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"/>
    <application android:label="Ensayo" android:debuggable="true" android:allowBackup="false" android:dataExtractionRules="@xml/reglas_extraccion" android:fullBackupContent="@xml/reglas_respaldo">
    <activity android:name=".MainActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity>
    <provider android:name="androidx.core.content.FileProvider" android:authorities="app.medicion.privada.fileprovider" android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths"/></provider>
    </application></manifest>"""
    manifest_file.write_text(body)
    compiled=work/'res.zip'
    bare=work/'sin-firma.apk'
    aligned=work/'alineada.apk'
    command(build/'aapt2','compile','--dir',res,'-o',compiled)
    command(build/'aapt2','link','-I',sdk/'platforms/android-36/android.jar','--manifest',manifest_file,'-A',assets.parent,'-o',bare,compiled)
    with ZipFile(bare,'a') as z:
        z.write(dex/'classes.dex','classes.dex')
    command(build/'zipalign','-f','4',bare,aligned)
    key=work/'ejemplo.jks'
    cert=work/'ejemplo.der'
    command('keytool','-genkeypair','-keystore',key,'-storepass','android','-keypass','android','-alias','prueba','-keyalg','RSA','-keysize','2048','-validity','3','-dname','CN=Fixture A1')
    command('keytool','-exportcert','-keystore',key,'-alias','prueba','-storepass','android','-file',cert)
    apk=folder/'copia.apk'
    command(build/'apksigner','sign','--ks',key,'--ks-pass','pass:android','--key-pass','pass:android','--out',apk,aligned)
    shutil.copyfile(apk,folder/'gradle.apk')
    (folder/'registro.json').write_text(json.dumps(dict(sha256=digest(apk),commit=os.environ['CANDIDATO'],arbolConCambiosLocales=False)))
    results,issues=inspect(folder,sdk,cert,refs)
    require(not issues,'fixture positiva: '+str(issues))
    print('PREFLIGHT OK: APK sintética firmada, formatos reales y '+str(len(results))+' comprobaciones',flush=True)

    expected={'xml/file_paths':0x7f010001,'xml/reglas_respaldo':0x7f010002,'xml/reglas_extraccion':0x7f010003}
    ids={v:k for k,v in expected.items()}
    template=ET.fromstring(body)
    for kind in ('nombre','id'):
        m=copy.deepcopy(template)
        if kind=='id':
            for e in m.iter():
                for k,v in list(e.attrib.items()):
                    if v.startswith('@xml/'): e.set(k,'@ref/'+hex(expected[v[1:]]))
        provider(m,ids)
        backup(m,ids)
        print('PREFLIGHT OK: referencias por '+kind,flush=True)

    def rejected(label, fn):
        try: fn()
        except ValueError:
            print('PREFLIGHT rechazo esperado:',label,flush=True)
            return
        raise RuntimeError('El inspector aceptó '+label)
    m=copy.deepcopy(template)
    ET.SubElement(m,'uses-permission',{NS+'name':'android.permission.INTERNET'})
    rejected('permiso inesperado',lambda:permissions_policy(m))
    m=copy.deepcopy(template)
    del m.find('application/activity').attrib[NS+'exported']
    rejected('exportación implícita',lambda:components(m))
    m=copy.deepcopy(template)
    ET.SubElement(m.find('application'),'service',{NS+'name':'.Extra',NS+'exported':'true'})
    rejected('servicio exportado',lambda:components(m))
    m=copy.deepcopy(template)
    m.find('application').set(NS+'allowBackup','true')
    rejected('backup habilitado',lambda:backup(m,ids))
    m=copy.deepcopy(template)
    m.find('application').set(NS+'dataExtractionRules','@xml/file_paths')
    rejected('enlace D2D incorrecto',lambda:backup(m,ids))
    m=copy.deepcopy(template)
    m.find('application/provider').set(NS+'exported','true')
    rejected('FileProvider exportado',lambda:provider(m,ids))
    m=copy.deepcopy(template)
    m.find('application/provider/meta-data').set(NS+'resource','@ref/0x70000000')
    rejected('recurso del proveedor desconocido',lambda:provider(m,ids))
    for n,sel in [('file_paths','external-path'),('reglas_extraccion','device-transfer'),('reglas_extraccion','cloud-backup'),('reglas_respaldo','exclude')]:
        original=ET.parse(refs/(n+'.xml')).getroot()
        changed=copy.deepcopy(original)
        changed.remove(changed.find(sel))
        rejected(n+'/'+sel,lambda:matching_rule(changed,original))
    mismatch=work/'distinto.der'
    mismatch.write_bytes(b'fixture de huella discordante')
    signed=command(build/'apksigner','verify','--verbose','--print-certs',apk)
    rejected('certificado discordante',lambda:expected_signature(signed,mismatch))
    shutil.copyfile(aligned,apk)
    _,issues=inspect(folder,sdk,cert,refs,emit=False)
    require(set(issues)=={'dos_copias','firma','registro_contrastado'},'fixture negativa: '+str(issues))
    print('PREFLIGHT rechazo esperado: APK sin firma, copias distintas y SHA del registro discordante',flush=True)
    print('PREFLIGHT COMPLETO',flush=True)

if __name__=='__main__':
    mode, folder, sdk, refs = sys.argv[1:5]
    folder,sdk,refs=map(Path,(folder,sdk,refs))
    if mode=='pruebas':
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            fixtures(Path(tmp),sdk,refs)
    elif mode=='inspeccionar':
        _,errors=inspect(folder,sdk,Path(sys.argv[5]),refs)
        print('DICTAMEN', 'conforme' if not errors else 'fallos: '+', '.join(errors),flush=True)
        sys.exit(bool(errors))
    else:
        raise ValueError('Modo inválido')
