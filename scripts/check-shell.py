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
 def open_shell():t.get_by_text('سطح منحني وقص حر',exact=True).tap(timeout=3000)
 open_shell()
 t.fill('#shell-h','7')
 assert t.is_disabled('#shellApply')
 t.fill('#shell-h','3')
 rect=t.locator('#shellTool canvas').bounding_box()
 def point(x,y):t.touchscreen.tap(rect['x']+rect['width']*x,rect['y']+rect['height']*y)
 point(.4,.3);point(.6,.7);point(.4,.7);point(.6,.3)
 assert t.is_disabled('#shellApply')
 t.tap('#shellUndo');assert not t.is_disabled('#shellApply')
 t.tap('#shellOct')
 t.fill('#shell-mm','7500')
 assert t.is_disabled('#shellApply')
 t.fill('#shell-mm','12');t.fill('#shell-density','7850')
 with t.expect_download() as obj:t.tap('#shellObj')
 assert 'f ' in obj.value.path().read_text()
 with t.expect_download() as totals:t.tap('#shellTotals')
 net,mm,vol,rho,mass=map(float,totals.value.path().read_text().splitlines()[1].split(','))
 assert mm==12 and abs(mass-vol*7850)<.001 and abs(vol-net*.012*(1-.012/15))<1e-8
 with t.expect_download() as dl:t.tap('#shellDXF')
 assert dl.value.path().read_text().count('LWPOLYLINE')==2
 t.fill('#shellTool input[maxlength]', 'Review 90')
 with t.expect_download() as rev:t.get_by_role('button',name='JSON',exact=True).tap()
 t.fill('#shell-w','14')
 t.set_input_files('#shellTool input[type=file]',rev.value.path())
 t.wait_for_function('document.getElementById("shell-w").value==="12"')
 t.tap('#shellApply')
 assert len(model()['shell']['cut'])==8
 t.keyboard.press('Control+z')
 assert not model().get('shell')
 t.keyboard.press('Control+y')
 assert len(model()['shell']['cut'])==8
 t.reload();t.click('#design')
 open_shell()
 t.tap('#shellRemove')
 assert not model()['shell']
 print('shell touch, DXF, undo redo, persistence, removal passed')
