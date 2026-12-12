import requests,hashlib,tarfile,zipfile,io,json,pathlib,base64
def npm(name,v):
 u=f'https://registry.npmjs.org/{name}'
 meta=requests.get(u+'/'+v,timeout=20).json()['dist']
 raw=requests.get(meta['tarball'],timeout=30).content
 if 'sha512-'+base64.b64encode(hashlib.sha512(raw).digest()).decode()!=meta['integrity']:raise ValueError(name)
 return tarfile.open(fileobj=io.BytesIO(raw))
e=npm('electron','45.7.0')
file='electron-v45.7.0-win32-x64.zip'
sha=json.load(e.extractfile('package/checksums.json'))[file]
print('expected',sha,flush=True)
rc=npm('rcedit','4.0.1')
pathlib.Path('rcedit.exe').write_bytes(rc.extractfile('package/bin/rcedit-x64.exe').read())
for filename,url,out in [('python.zip','https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip','python'),(file,'https://npmmirror.com/mirrors/electron/45.7.0/'+file,'electron')]:
 p=pathlib.Path(filename)
 if not p.exists():
  with requests.get(url,stream=True,timeout=60) as r,p.with_suffix('.part').open('wb') as f:
   r.raise_for_status()
   for block in r.iter_content(1048576):f.write(block)
  p.with_suffix('.part').rename(p)
 with p.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
 print(filename,digest,flush=True)
 expected=sha if filename==file else "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3"
 if digest!=expected:raise ValueError("Checksum mismatch: "+filename)
 zipfile.ZipFile(p).extractall(out)
