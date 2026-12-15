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
 import json,hashlib,xml.etree.ElementTree as ET
 t.click('#design');t.click('#deliveryLaunch')
 t.locator('#impact summary').first.click()
 original=t.evaluate("localStorage.getItem('madar-frame-v1')")
 old=json.loads(original)
 old['holes']=[[[30,0,20]]]
 old['metadata'][0]['grade']='S235'
 old['reviewTasks']=[['["sheet","P1",null,null,null,null]','private-team',1,'2026-12-31','private-note']]
 raw=t.evaluate("m=>JSON.stringify(m)",old).encode()
 t.set_input_files('#impactFile',dict(name='old.json',mimeType='application/json',buffer=raw))
 t.locator('#changePack summary').click()
 t.wait_for_function("()=>document.querySelector('#changePack img')?.naturalWidth===860")
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 for include in [False,True]:
  t.locator('#includeTaskData').set_checked(include)
  with t.expect_download() as d:t.click('#downloadChanges')
  with zipfile.ZipFile(d.value.path()) as f:
   assert not f.testzip()
   assert len(f.namelist())==11
   assert b'PENDING' in f.read('review.csv') and b'plates/P1.svg' in f.read('review.csv')
   contents=b''.join(f.read(name) for name in f.namelist())
   for token in [b'private-team',b'private-note']:assert (token in contents)==include
   xml=ET.fromstring(f.read('plates/P1.svg'))
   assert [x.attrib['cx'] for x in xml.iter('{http://www.w3.org/2000/svg}circle')]==['30','0']
   assert b'Grade / Holes' in f.read('shop.csv')
   for path,sha in list(csv.reader(io.StringIO(f.read('checksums.csv').decode('utf-8-sig'))))[1:]:
    assert hashlib.sha256(f.read(path)).hexdigest()==sha
   assert hashlib.sha256(raw).hexdigest().encode() in f.read('index.csv')
 assert original==t.evaluate("localStorage.getItem('madar-frame-v1')")
 print('ZIP, SVG comparison, privacy and integrity passed')
 archive=d.value.path().read_bytes()
 t.locator('#incoming summary').first.click()
 def receive(package):
  t.set_input_files('#incomingFile',dict(name='changes.zip',mimeType='application/zip',buffer=package))

 receive(archive)

 t.locator('#incoming [data-match=CURRENT]').wait_for()
 t.wait_for_function("()=>document.querySelector('#incoming img')?.naturalWidth===860")
 assert t.locator('#incoming button').first.is_enabled()
 with t.expect_download() as receipt:t.get_by_text('إيصال الفحص',exact=False).click()
 assert 'PENDING' in receipt.value.path().read_text(encoding='utf-8-sig')
 t.locator('#incoming summary').filter(has_text='المهام').click()
 t.locator('#incoming td').filter(has_text='private-note').wait_for()
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 t.locator('#incoming button').first.click()
 t.get_by_text('العودة للتسليم',exact=True).click()
 t.locator('#incoming button').nth(1).click()
 assert t.locator('#pro strong').filter(has_text='P1').count()
 t.select_option('#toolChoice',label='مراجعة التسليم')
 t.locator('#incoming summary').first.click()
 def modified(path,replace):
  buf=io.BytesIO()
  with zipfile.ZipFile(io.BytesIO(archive)) as src,zipfile.ZipFile(buf,'w') as dst:
   for name in src.namelist():
    content=src.read(name)
    if name==path:content=replace(content)
    dst.writestr(name,content)
  return buf.getvalue()
 receive(modified('shop.csv',lambda data:data.replace(b'S235',b'S355')))
 t.locator('#incoming .warn').filter(has_text='تعذّر التحقق').wait_for()
 assert not t.locator('#incoming button').count()
 t.evaluate("""()=>{
 const key='madar-frame-v1',m=JSON.parse(localStorage.getItem(key))
 m.metadata[0].grade='S275'
 localStorage.setItem(key,JSON.stringify(m))
 }""")
 t.reload();t.click('#design');t.click('#deliveryLaunch');t.locator('#incoming summary').first.click()
 receive(archive)
 t.locator('#incoming [data-match=DIFFERENT]').wait_for()
 assert t.locator('#incoming button').first.is_disabled()
 assert t.locator('#incoming button').nth(1).is_disabled()
 print('Incoming package navigation, checksum mismatch and model mismatch passed')

 t.evaluate("s=>localStorage.setItem('madar-frame-v1',s)",raw.decode())
 t.reload();t.click('#design');t.click('#deliveryLaunch')
 t.locator('#incoming summary').first.click()
 receive(archive)
 t.locator('#incoming [data-match=PREVIOUS]').wait_for()
 assert t.locator('#incoming button').first.is_disabled()
 print('Previous revision identified')
