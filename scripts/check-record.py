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
 import json
 t.evaluate("""()=>localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts:[[0,0,0,0,.2,3,.4]],angles:[0],metadata:[{grade:'S355',mark:1}]}))""")
 t.click('#design');t.click('#proLaunch')
 t.select_option('#toolChoice',label='تحليل الإطار 3D')
 def press(s):t.locator('#pro').get_by_text(s,exact=True).last.click()
 f=t.locator('#pro form input[type=number]:enabled')
 for i,v in enumerate(['200','0.3','10','1','100','100','5','1']):f.nth(i).fill(v)
 f.nth(-2).fill('355');f.last.fill('1')
 t.locator('#pro summary').filter(has_text='6.32').click()
 t.fill('#rectEC','P1, 1, 50000, 50000')
 press('تحليل الحالة')
 press('ملف مراجعة مستقل')
 with t.expect_download() as dl:t.click('#exportRecord')
 record=json.loads(dl.value.path().read_text())
 assert 'MN kNm' in str(record)
 t.set_input_files('#compareRecord',dl.value.path())
 t.get_by_text('تطابق البيانات دون اعتماد',exact=True).wait_for()
 record['record']['controls']=[]
 t.set_input_files('#compareRecord',{'name':'modified.json','mimeType':'application/json','buffer':json.dumps(record).encode()})
 t.get_by_text('الملف غير صالح أو البصمة غير متطابقة',exact=True).wait_for()
 print('Frame check, export, comparison and tamper detection passed')
