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
 t.wait_for_selector("#design")
 t.set_input_files('#project',{'name':'sections.json','mimeType':'application/json','buffer':b'[[0,0,0,0,0.1,4,0.2,"IPE 200"],[0,3,0,0,0.2,4,0.5,"I CUSTOM 500x200x4x10"],[0,6,0,0,0.1,4,0.1,"CHS CUSTOM 100x5"],[0,9,0,0,0.2,4,0.2,"CHS CUSTOM 200x1"]]'})
 t.wait_for_timeout(400)
 t.click('#design');t.click('#proLaunch')
 t.select_option('#toolChoice',label='تحليل الإطار 3D')
 def press(s):t.locator('#pro').get_by_text(s,exact=True).last.click()
 f=t.locator('#pro form input[type=number]:enabled')
 for i,v in enumerate(['200','0.3','10','1','100','100','5','1']):f.nth(i).fill(v)
 f.nth(-2).fill('355');f.last.fill('1')
 t.locator('#pro form select').nth(1).select_option('1')
 press('تحليل الحالة')
 print(t.inner_text('#pro')[-760:])
 with t.expect_download() as dl:press('CSV')
 rows=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 classes={r[1]:r for r in rows if len(r)==9 and r[1] in ['IPE 200','I CUSTOM 500x200x4x10']}
 print(classes)
 assert classes['IPE 200'][6:8]==['3','1']
 assert classes['I CUSTOM 500x200x4x10'][6:8]==['4','4']
 assert any('CHECK CLASS 4' in str(r) for r in rows)

 table=next(i for i,r in enumerate(rows) if 'Vpl,T kN' in r)
 assert rows[table+1][0]=='3' and float(rows[table+1][6])==950
 coverage=next(i for i,r in enumerate(rows) if 'CHS V–T' in r)
 assert rows[coverage+3][-2]=='CHECKED' and rows[coverage+4][-2]=='—'
