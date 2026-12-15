"""Serve client/ on localhost:8066. Verify review and downloads on a phone viewport."""
from playwright.sync_api import sync_playwright
import csv,io,os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':390,'height':844})
 t.set_default_timeout(9000)
 t.on('pageerror',lambda e: print(e))
 t.on('dialog',lambda d:d.accept())
 t.goto('http://127.0.0.1:8066/')
 t.evaluate("""()=>{
 const parts=[[0,0,0,0,.4,3,.4],[1,2,2.9,0,4,.2,.1,'IPE 200'],[0,4,0,0,.4,3,.4],[1,7,4,0,2,.2,.1,'IPE 200']]
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,metadata:[{mark:1,cage:[30,14,8,150]},{mark:2},{mark:3},{mark:4}],angles:[0,0,0,0],records:[{target:'P2',mode:1,plane:2,rev:1,hash:'0'.repeat(64),when:'2026-11-01'}]}))
 }""")
 t.click('#design');t.click('#deliveryLaunch')
 board=t.locator('#delivery')
 import json
 t.locator('#impact summary').first.click()
 before=t.evaluate("localStorage.getItem('madar-frame-v1')")
 old=json.loads(before)
 def send(js):
  t.set_input_files('#impactFile',dict(name='previous.json',mimeType='application/json',buffer=json.dumps(js).encode()))
 def export():
  with t.expect_download() as dl:t.get_by_text('Δ CSV',exact=True).click()
  return list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 send(old)
 t.locator('#impact .result').filter(has_text='0 / 0 / 0').wait_for()
 assert ['Σ Δ','0','0','0','0','0'] in export()
 old['parts'][1][4]=3
 old['metadata'][0]['cage'][3]=200
 old['records']=[]
 old['metadata'][3]['mark']=9
 send(old)
 t.locator('#impact .result').filter(has_text='1 / 1 / 2').wait_for()
 data=export()
 assert ['Σ Δ','0','1','0','0',next(r[5] for r in data if r and r[0]=='Σ Δ')] in data
 assert any(r and r[0]=='P2' and 'STALE' in r[-1] for r in data)
 assert any(len(r)==7 and r[2]=='link' and int(r[5])>0 for r in data)
 assert t.evaluate("localStorage.getItem('madar-frame-v1')")==before
 t.locator('#impact').get_by_text('عزل التغييرات 3D').click()
 t.get_by_text('العودة للتسليم',exact=True).click()
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 t.locator('#impact').get_by_text('فتح الرسومات المتأثرة',exact=False).click()
 assert 'P2' in t.locator('#pro strong').last.inner_text() or t.locator('#pro strong').filter(has_text='P2').count()
 t.select_option('#toolChoice',label='مراجعة التسليم')
 t.locator('#impact summary').first.click()
 old['metadata'][3]['mark']=2
 send(old)
 t.locator('#impact .warn').wait_for()
 assert t.evaluate("localStorage.getItem('madar-frame-v1')")==before
 print('Impact comparison passed')
