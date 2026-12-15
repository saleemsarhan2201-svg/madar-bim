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
 const parts=[[0,0,0,0,.4,3,.4],[1,0,2.9,0,4,.2,.1,'IPE 200']]
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,metadata:[{mark:1,cage:[30,14,8,150]},{mark:2,grade:'S355'}],angles:[0,0],records:[{target:'P2',mode:1,plane:2,rev:1,hash:'0'.repeat(64),when:'2026-11-01'}]}))
 }""")
 t.click('#design');t.click('#deliveryLaunch')
 board=t.locator('#delivery')
 board.locator('select').nth(1).select_option(label='طرف على محور عضو دون عقدة مشتركة')
 assert board.locator('tr a').count()==1
 assert '2000.000 mm' in board.inner_text()
 board.get_by_text('عزل نتائج البحث 3D').click()
 t.get_by_text('العودة للتسليم',exact=True).click()
 assert board.locator('tr a').count()==1
 board.locator('tr a').first.click()
 board.locator('input[placeholder="ملاحظة"]').fill('<script>bad()</script>')
 board.get_by_text('حفظ المهمة في المشروع').click()
 t.click('#design');t.click('#deliveryLaunch')
 with t.expect_download() as dl:t.click('#handoverDownload')
 s=dl.value.path().read_text()
 assert '<script>' not in s and '&lt;script&gt;' in s
 h=b.new_page(viewport={'width':390,'height':844})
 h.set_content(s)
 assert h.locator('#s0 tbody tr').count()==4
 assert h.locator('#s4 tbody tr').count()==2
 assert 'STALE' in h.locator('#s2').inner_text()
 assert h.evaluate("Array.from(document.links).every(a=>document.getElementById(a.hash.slice(1)))")
 assert h.locator('#P2 a[href="#D1"]').count()==1
 assert h.evaluate('document.documentElement.scrollWidth<=390')
 print('Handover and 3D checks passed')
 t.evaluate("""()=>{
 const k='madar-frame-v1',m=JSON.parse(localStorage.getItem(k))
 m.metadata[1].grade='S235'
 localStorage.setItem(k,JSON.stringify(m))
 }""")
 t.reload();t.click('#design');t.click('#deliveryLaunch')
 t.select_option('#reviewStatus','5')
 assert board.locator('tr a').count()==1 and '2000.000 mm' in board.inner_text()
 print('Second member revision detected')
