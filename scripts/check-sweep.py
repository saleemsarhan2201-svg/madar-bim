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
 t.get_by_text('سطح منحني وقص حر',exact=True).click()
 t.click('#shellT');t.click('#shellApply')
 t.click('#design');t.click('#proLaunch')
 def tab(label):t.select_option('#toolChoice',label=label)
 tab('تحليل قشري')
 for key,v in [('E','200'),('Nu','.3'),('P','1')]:t.fill('#fe'+key,v)
 t.fill('#feHz','12');t.fill('#feFy','355');t.fill('#feGamma','1.05')
 t.fill('#feLimit','1');t.click('#feRun');assert t.locator('#feCompare').count()
 assert t.locator('#feMode').count(),t.inner_text('#pro')[-400:]
 assert '6.1' in t.inner_text('#feYield')
 t.fill('#scanTo','24');t.click('#feSweep')
 assert 'Hz' in t.inner_text('#scanPeak')
 with t.expect_download() as dl:t.click('#sweepCSV')
 assert len(dl.value.path().read_text().splitlines())>=105
 t.fill('#scanFrom','26');assert not t.locator('#scanPeak').count()
 t.select_option('#feMode','2')
 with t.expect_download() as dl:t.click('#feCSV')
 assert 'sample VM MPa' in dl.value.path().read_text()
 t.fill('#feP','2');assert not t.locator('#feMode').count()
 tab('تجهيز السطح')
 for i,v in enumerate(['8100','15000','15']):t.fill('#bed'+str(i),v)
 assert '90°' in t.inner_text('#bedResult')
 t.fill('#bed2','10');assert 'THICKNESS' in t.inner_text('#bedResult')
 print('Shell UI, mode, export, reset and machine envelope passed')
