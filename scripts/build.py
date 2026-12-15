from pathlib import Path
import gzip,json,base64,shutil
d=Path('dist')
(d/'server').mkdir(parents=True,exist_ok=True)
(d/'.openai').mkdir(exist_ok=True)
shutil.copy('.openai/hosting.json',d/'.openai')
files={'/'+p.name:base64.b64encode(gzip.compress(p.read_bytes(),mtime=0)).decode() for p in Path('client').iterdir() if p.is_file()}
(d/'server/index.js').write_text('const assets='+json.dumps(files)+';\n'+Path('worker/index.js').read_text())
