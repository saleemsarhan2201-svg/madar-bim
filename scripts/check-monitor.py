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
 import zipfile
 t.evaluate("""()=>{
 const parts=[[-6,0],[6,0],[6,8],[-6,8]].map(([x,z])=>[0,x,0,z,.4,5,.4])
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,angles:[0,0,0,0],shell:{x:0,y:5,z:0,w:12,h:3,l:8,mm:12,density:7850,cut:[[.3,.3],[.7,.3],[.7,.7],[.3,.7]]}}))
 }""")
 t.click('#design')
 t.click('#proLaunch')
 def tab(label):t.select_option('#toolChoice',label=label)
 tab('تحليل قشري')
 for key,v in [('E','200'),('Nu','.3'),('P','1')]:t.fill('#fe'+key,v)
 t.fill('#feHz','12');t.fill('#feFy','355');t.fill('#feGamma','1.05')
 t.fill('#feLimit','1');t.click('#feRun');assert t.locator('#feCompare').count()
 assert t.locator('#feMode').count(),t.inner_text('#pro')[-400:]
 assert '6.1' in t.inner_text('#feYield')
 t.select_option('#feMode',label='VM cycle MPa')
 t.locator('#pro').get_by_text('إجهادات الوجهين',exact=True).click()
 with t.expect_download() as dl:t.click('#faceCSV')
 assert 'VM cycle MPa' in dl.value.path().read_text()
 tab('CNC · MTConnect')
 xml='<MTConnectStreams xmlns="urn:mtconnect.org:MTConnectStreams:2.0"><Header creationTime="2026-12-13T04:00:00Z"/><Streams><DeviceStream name="TEST"><ComponentStream componentId="cnc"><Events><Execution timestamp="2026-12-13T03:00:00Z">READY</Execution></Events></ComponentStream></DeviceStream></Streams></MTConnectStreams>'
 hits=[]
 def agent(route):
  hits.append(1)
  route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/xml'},body=xml if len(hits)==1 else xml.replace('READY','ACTIVE').replace('04:00:00','04:00:15'))
 t.route('https://test.invalid/current',agent)
 t.fill('#mtURL','https://test.invalid/current')
 t.click('#mtLive')
 t.get_by_text('READY',exact=True).wait_for()
 t.get_by_text('ACTIVE',exact=True).first.wait_for(timeout=20000)
 assert 'Before' in t.inner_text('#pro') and len(hits)==2
 t.click('#mtLive')
 assert 'ACTIVE' not in t.inner_text('#pro')
 print('MTConnect simulated 15s refresh, history and stop passed')
