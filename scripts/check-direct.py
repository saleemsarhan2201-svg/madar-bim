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
 if t.locator('aside.open').count():t.click('#closeSide')
 def model():return json.loads(t.evaluate("localStorage.getItem('madar-frame-v1')"))
 def start():
  t.tap('#directStart')
  t.wait_for_selector('#directApply')
 def mode(key):t.tap('[data-mode='+key+']')
 rect=t.locator('#c').bounding_box()
 t.touchscreen.tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
 start()
 before=model()
 assert t.locator('.axisGrip').count()==3
 cdp=t.context.new_cdp_session(t)
 a=t.locator('.axisGrip').nth(1).bounding_box()
 def touch(kind,dy=0):
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':a['x']+18,'y':a['y']+18+dy}]})
 touch('touchStart');touch('touchMove',-35);touch('touchEnd')
 assert float(t.locator('#dimCard input').nth(1).input_value())>0
 t.tap('#directCancel')
 assert model()==before
 start();mode('length')
 t.fill('#dimCard input','9000')
 t.tap('#directApply')
 q=model()['parts'][0]
 assert q[4]==9
 assert abs(q[1]-.5*math.cos(math.radians(15))*math.cos(math.radians(25)))<1e-9
 assert abs(q[2]-.5*math.sin(math.radians(15)))<1e-9
 start();mode('rotate');t.tap('#dimCard button:text("+90°")');t.tap('#directApply')
 assert model()['angles']==[115,115]
 start();mode('copy');t.locator('#dimCard input').first.fill('8000');t.tap('#copySpan')
 t.fill('#copyCount','51')
 assert t.is_disabled('#directApply')
 t.fill('#copyCount','4')
 assert '2000 / 0 / 0' in t.inner_text('#dimCard output')
 t.tap('#directApply')
 assert len(model()['parts'])==10
 for i in range(0,10,2):
  meta=model()["metadata"]
  assert meta[i+1]["host"]==meta[i]["mark"]==i+1 and meta[i]["group"]==meta[i+1]["group"]
 assert all(abs(row[1]-q[1]-2*i)<1e-8 for i,row in enumerate(model()["parts"][::2]))
 t.keyboard.press('Control+z')
 assert len(model()['parts'])==2
 t.keyboard.press('Control+y')
 assert len(model()['parts'])==10
 print('touch, cancel, stretch, rotate, copy and undo passed')
 t.keyboard.press('Control+z')
 t.touchscreen.tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
 start();mode('grid')
 t.fill('#gridY','2')
 t.fill('#gridX','201')
 assert t.is_disabled('#directApply')
 t.fill('#gridX','3')
 t.locator('#dimCard input').first.fill('0')
 assert t.is_disabled('#directApply')
 t.locator('#dimCard input').first.fill('5000')
 assert '× 11' in t.inner_text('#dimCard output')
 t.tap('#directApply')
 data=model()
 assert len(data['parts'])==24
 for i in range(0,24,2):
  assert data['metadata'][i+1]['host']==data['metadata'][i]['mark']
 original=data['parts'][0]
 assert {tuple(round(a[j]-original[j],4) for j in (1,2,3)) for a in data['parts'][::2]}=={(x,y,z) for x in (0,5,10) for y in (0,3) for z in (0,5)}
 start();mode('grid')
 assert t.is_disabled('#directApply')
 t.tap('#directCancel')
 t.keyboard.press('Control+z')
 assert len(model()['parts'])==2
 print('3x2x2 grid, duplicate prevention, links and undo passed')
 t.touchscreen.tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
 start();mode('arc')
 t.fill('#arc-total','4')
 t.fill('#arc-sweep','0')
 assert t.is_disabled('#directApply')
 t.fill('#arc-sweep','360')
 t.screenshot(path='/tmp/arc87.png')
 t.tap('#directApply')
 data=model()
 assert len(data['parts'])==8
 for i,(dx,dz) in enumerate([(0,0),(-5,-5),(-10,0),(-5,5)]):
  a=data['parts'][2*i]
  assert abs(a[1]-original[1]-dx)<1e-7 and abs(a[3]-original[3]-dz)<1e-7
  assert data['angles'][2*i:2*i+2]==[(115+90*i)%360]*2
  assert data['metadata'][2*i+1]['host']==data['metadata'][2*i]['mark']
 t.keyboard.press('Control+z')
 t.touchscreen.tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
 start();mode('arc')
 t.fill('#arc-total','3');t.fill('#arc-sweep','-180');t.fill('#arc-rise','250')
 t.tap('#arcTurn');t.tap('#copyLinks');t.tap('#directApply')
 data=model()
 assert len(data['parts'])==4 and data['angles']==[115]*4
 assert abs(data['parts'][-1][2]-original[2]-.5)<1e-8
 assert abs(data['parts'][2][3]-original[3]-5)<1e-7
 print('Polar array, linked orientation, reverse helix, fixed direction passed')
