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
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,angles:[0,0,0,0],shell:{x:0,y:5,z:0,w:12,h:3,l:8,mm:12,density:7850,cut:[[.1,.1],[.4,.1],[.4,.4],[.1,.4]]}}))
 }""")
 t.click('#design')
 with t.expect_download() as dl:t.get_by_text('جدول CSV',exact=True).click()
 records=list(csv.reader(io.StringIO(dl.value.path().read_text())))
 assert len(records)==6 and all(len(r)==27 for r in records) and float(records[-1][-1])>0
 t.click('#proLaunch')
 def tab(label):t.select_option('#toolChoice',label=label)
 tab('عرض سعر')
 assert 'السطح المنحني الصافي' in t.inner_text('#pro')
 tab('تجهيز السطح')
 with t.expect_download() as dl:t.click('#shellZip')
 with zipfile.ZipFile(dl.value.path()) as z:
  assert len(z.namelist())==7 and not z.testzip()
  assert len(z.read('S1-opening.csv').splitlines())==5
 tab('تحليل الإطار 3D')
 assert t.input_value('#shellGravity')=='0'
 t.select_option('#shellGravity','1')
 f=t.locator('#pro form input[type=number]:enabled')
 f.nth(0).fill('200');f.nth(1).fill('.3')
 t.locator('#pro').get_by_text('تحليل الحالة',exact=True).last.click()
 assert t.locator('#shellApplied').count(),t.inner_text('#pro')[-350:]
 print('Schedule, quote, review ZIP and shell-only static load passed')
