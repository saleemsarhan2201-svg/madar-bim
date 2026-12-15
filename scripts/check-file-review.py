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
 const a=[0,0,0,400,450,16,2,2,300,320,20,70,200,8,0]
 const parts=[[4,0,-.225,0,.4,.45,.016,null,a]]
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,metadata:[{mark:1,grade:'S355'}],holes:[[[0,0,20]]],angles:[0]}))
 }""")
 t.click('#design');t.click('#proLaunch')
 t.select_option('#toolChoice',label='حزمة رسومات القطع')
 with t.expect_download() as d:t.get_by_text('DSTV · NC1 · ZIP',exact=True).click()
 archive=d.value.path().read_bytes()
 data=zipfile.ZipFile(d.value.path()).read('F001.nc1')
 t.locator('#fileReview summary').click()
 def file(data,name='F001.nc1'):return dict(name=name,mimeType='text/plain',buffer=data)
 def check(files):
  t.set_input_files('#reviewNCFiles',files)
  t.get_by_text('فحص الدفعة',exact=True).click()
  with t.expect_download() as d:t.get_by_text('NC1 · CSV',exact=True).click()
  return list(csv.reader(io.StringIO(d.value.path().read_text(encoding='utf-8-sig'))))[2:]
 r=check([file(data)])[0]
 assert check([file(archive,'Madar.zip')])[0]==r
 for bad in [archive[:-1],archive.replace(b'S355',b'S235')]:
  t.set_input_files('#reviewNCFiles',file(bad,'Bad.zip'))
  t.get_by_text('فحص الدفعة',exact=True).click()
  t.get_by_text('حزمة ZIP تالفة',exact=False).wait_for()
  assert not t.locator('#fileReview table').count()
 print('ZIP import and corruption checks passed')
 print(r)
 assert r[5]=='MATCH' and r[6]=='NO PART DRAWING' and len(r[-1])==64
 r=check([file(data.replace(b'S355',b'S235')),file(data)])[0]
 assert 'DUPLICATE' in r[5] and 'GRADE' in r[5]
 assert [r[5] for r in check([file(data,'F002.nc1')])]==['MISSING','EXTRA']
 assert 'BO' in check([file(data.replace(b'20.000\r\nEN',b'22.000\r\nEN'))])[0][5]
 t.fill('#edgeMin','200')
 assert not t.locator('#fileReview table').count()
 assert 'CLEARANCE' in check([file(data)])[0][5]
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 print('NC1 review passed')
 t.locator('#fileReview button').filter(has_text='فتح الرسومات').click()
 assert t.locator('#pro strong').filter(has_text='P1 · 1 / 1').count()==1
 t.get_by_text('تسجيل إصدار',exact=True).click()
 t.wait_for_function("()=>JSON.parse(localStorage.getItem('madar-frame-v1')).records.length===1")
 t.select_option('#toolChoice',label='حزمة رسومات القطع')
 t.locator('#fileReview summary').click()
 r=check([file(data)])[0]
 print(r)
 assert 'CURRENT' in r[6] and r[5]=='MATCH'
 t.evaluate("""()=>{
 const key='madar-frame-v1',m=JSON.parse(localStorage.getItem(key))
 m.metadata[0].grade='S235'
 localStorage.setItem(key,JSON.stringify(m))
 }""")
 t.reload();t.click('#design');t.click('#proLaunch')
 t.select_option('#toolChoice',label='حزمة رسومات القطع')
 t.locator('#fileReview summary').click()
 r=check([file(data)])[0]
 assert 'STALE' in r[6] and 'GRADE' in r[5]
 print('Drawing revision passed')
