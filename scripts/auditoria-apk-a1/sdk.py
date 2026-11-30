from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import tempfile
import hashlib
import xml.etree.ElementTree as ET
import os
import shutil

root = Path(os.environ['ANDROID_HOME'])
base = 'https://dl.google.com/android/repository/'
tree = ET.fromstring(urlopen(base + 'repository2-3.xml',timeout=45).read())
for pkg, folder, checks in [
    ('platforms;android-36', 'platforms/android-36', ['android.jar','core-for-system-modules.jar','framework.aidl']),
    ('build-tools;35.0.0', 'build-tools/35.0.0', ['aapt','aapt2','aidl','apksigner','lib/apksigner.jar','lib/d8.jar','zipalign']),
]:
    spec = next(x for x in tree.iter() if x.tag.split('}')[-1]=='remotePackage' and x.get('path')==pkg)
    archive = next(a for a in spec.findall('./archives/archive') if a.findtext('host-os') in ('linux',None))
    item = archive.find('complete')
    archive_name = item.findtext('url')
    assert '/' not in archive_name and archive_name.endswith('.zip')
    checksum = item.find('checksum')
    alg = checksum.get('type') or {40:'sha1',64:'sha256'}[len(checksum.text.strip())]
    with tempfile.TemporaryFile() as tmp:
        with urlopen(base+archive_name,timeout=60) as src: shutil.copyfileobj(src,tmp)
        assert tmp.tell()==int(item.findtext('size'))
        tmp.seek(0)
        assert hashlib.file_digest(tmp,alg).hexdigest()==checksum.text.strip()
        tmp.seek(0)
        with ZipFile(tmp) as z:
            for name in checks:
                local = root/folder/name
                choices = [p for p in z.namelist() if p.endswith('/'+name) and len(p.split('/'))==len(name.split('/'))+1]
                assert len(choices)==1 and local.is_file(), (pkg,name)
                with local.open('rb') as installed, z.open(choices[0]) as upstream:
                    assert hashlib.file_digest(installed,'sha256').digest()==hashlib.sha256(upstream.read()).digest(), (pkg,name)
        print(pkg, 'archivos cotejados con distribución Google:', len(checks))
