# Bundle client/ and worker/index.js into dist/server/index.js (gzip + base64 assets, then the worker).
import base64,gzip,json,os,pathlib
root=pathlib.Path(__file__).resolve().parent.parent
assets={}
for name in sorted(os.listdir(root/'client')):
    path=root/'client'/name
    if path.is_file():assets['/'+name]=base64.b64encode(gzip.compress(path.read_bytes(),9,mtime=0)).decode()
out=root/'dist'/'server'/'index.js'
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text('const assets='+json.dumps(assets)+';\n'+(root/'worker'/'index.js').read_text())
print(len(assets),'assets',out.stat().st_size,'bytes')
