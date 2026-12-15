"""Serve client/ on localhost:8066. Verify direct manipulation on a phone viewport."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 t=b.new_page(is_mobile=True,has_touch=True,viewport={'width':390,'height':844})
 t.set_default_timeout(9000)
 t.on('pageerror',lambda e: print(e))
 t.on('dialog',lambda d:d.accept())
 t.goto('http://127.0.0.1:8066/')
 import json,math
 t.evaluate("""()=>{
 const parts=[[1,0,0,0,8,.6,.5],[4,4,0,0,.02,.3,.2,null,[4,0,0,200,300,20,2,2,80,80,16,60,120,6,1]]]
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,metadata:[{mark:1,pitch:15},{mark:2,host:1,end:1}],angles:[25,25]}))
 }""")
 t.click('#design')
 def model():return json.loads(t.evaluate("localStorage.getItem('madar-frame-v1')"))
 t.get_by_text('سقف مقوّس وفتحة',exact=True).tap(timeout=3000)
 t.check('#vault-opening')
 t.fill('#vault-end','9')
 assert t.is_disabled('#vaultAdd')
 t.fill('#vault-end','6')
 with t.expect_download() as dl:t.tap('#vaultSchedule')
 lines=dl.value.path().read_text().splitlines()
 assert len(lines)==31 and lines[1].startswith('1,') and lines[-1].startswith('24,')
 assert sum(line.startswith('10,') for line in lines)==2
 t.tap('#moreOpening')
 t.fill('[data-bound=start]','5')
 t.fill('[data-bound=end]','7')
 with t.expect_download() as dl:t.tap('#vaultFlat')
 flat=dl.value.path().read_text()
 assert flat.count('LWPOLYLINE')==30 and '7000' in flat and flat.rstrip().endswith('EOF')
 t.fill('[data-bound=start]','6.5')
 with t.expect_download() as dl:t.tap('#vaultFlat')
 assert dl.value.path().read_text().count('LWPOLYLINE')==36
 t.tap('#vaultAdd')
 assert len(model()['parts'])==38
 assert len(set(p['group'] for p in model()['metadata'][2:]))==1
 t.keyboard.press('Control+z')
 assert len(model()['parts'])==2
 t.keyboard.press('Control+y')
 assert len(model()['parts'])==38
 t.reload()
 t.click('#design')
 assert len(model()['parts'])==38
 t.get_by_text('تدقيق محاور العناصر',exact=True).tap(timeout=3000)
 assert t.locator('#axisAudit').is_visible()
 print('Vault with opening, persistence and member audit passed')
