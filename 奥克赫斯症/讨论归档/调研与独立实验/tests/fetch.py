"""Optional. Public GitHub via urllib, or supply a local source folder following lock.json.
No credentials are accessed. Existing files are checked, never overwritten."""
from pathlib import Path as P
import json,urllib.request,urllib.parse,hashlib,sys
root=P(sys.argv[1] if len(sys.argv)>1 else '../work')
for k,v in json.loads(P('tests/lock.json').read_text()).items():
 p=root/k
 if p.exists():b=p.read_bytes()
 elif v['url']=='inline':b=v['value'].encode()
 else:
  url=urllib.parse.quote(v['url'],safe='/:@')
  if not url.startswith('https://raw.githubusercontent.com/'):raise ValueError(k)
  try:
   with urllib.request.urlopen(url,timeout=30) as f:b=f.read()
  except OSError:raise RuntimeError('请按 lock.json 手动放入有权读取的源码文件 '+str(p)) from None
 if hashlib.sha256(b).hexdigest()!=v['hash']:raise ValueError('SHA256 mismatch '+k)
 if not p.exists():p.parent.mkdir(exist_ok=True,parents=True);p.write_bytes(b)
print('Source lock checked')