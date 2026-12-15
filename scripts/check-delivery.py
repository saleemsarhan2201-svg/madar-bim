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
 const parts=[[0,0,0,0,.4,3,.4],[1,2,2.9,0,4,.2,.1,'IPE 200'],[0,4,0,0,.4,3,.4],[1,7,4,0,2,.2,.1,'IPE 200']]
 localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts,metadata:[{mark:1,cage:[30,14,8,150]},{mark:2},{mark:3},{mark:4}],angles:[0,0,0,0],records:[{target:'P2',mode:1,plane:2,rev:1,hash:'0'.repeat(64),when:'2026-11-01'}]}))
 }""")
 t.click('#design');t.click('#deliveryLaunch')
 board=t.locator('#delivery')
 board.locator('select').nth(1).wait_for()
 print(board.inner_text())
 assert board.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
 assert 'عضو غير متصل' in board.inner_text() and 'قفص' in board.inner_text()
 with t.expect_download() as dl:board.get_by_text('BBS · CSV').click()
 bbs=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert len(bbs)==4 and bbs[2][4]=='4' and bbs[3][4]=='21'
 board.get_by_text('ملخص ذكي محلي').click()
 board.get_by_text('النموذج المحلي غير متاح',exact=False).wait_for()
 board.locator('select').nth(1).select_option(label='الخامة غير مسجلة')
 board.locator('tr button').first.click()
 assert t.locator('#pro input[type=search]').input_value()=='P2'
 t.select_option('#toolChoice',label='مراجعة التسليم')
 board.locator('select').nth(1).select_option(label='طرف مشترك بلا تفصيلة مرتبطة')
 assert board.locator('tr button').count()==2
 board.get_by_text('إسناد مهمة ومتابعتها').click()
 board.locator('input').last.fill('Test')
 with t.expect_download() as dl:board.get_by_text('تصدير المهام',exact=False).click()
 rows=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert len(rows)==3 and rows[1][3]=='Test'
 board.locator('tr button').first.click()
 assert t.input_value('#jointEnd')=='1' and t.input_value('#pro select[multiple]')=='2'
 t.select_option('#toolChoice',label='مراجعة التسليم')
 board.locator('select').nth(1).select_option(label='تغيّر الرسم')
 board.locator('tr button').first.click()
 assert t.input_value('#pro canvas >> xpath=../div[1]/select[2]')=='1'

 t.select_option('#toolChoice',label='مراجعة التسليم')
 board.locator('select').nth(1).select_option(label='طرف مشترك بلا تفصيلة مرتبطة')
 board.locator('tr a').last.click()
 t.fill('#reviewDate','2027-01-10')
 t.select_option('#reviewState','1')
 board.locator('input').last.fill('Test')
 t.get_by_text('حفظ المهمة في المشروع',exact=True).click()
 t.reload();t.click('#design');t.click('#deliveryLaunch')
 t.select_option('#reviewStatus','2')
 assert board.locator('tr a').count()==1
 assert 'Test' in board.locator('tr a').inner_text()
 assert '2027-01-10' in board.locator('tr a').inner_text()
 board.get_by_text('تخطيط القص حسب المرحلة').click()
 with t.expect_download() as dl:board.get_by_text('Cut · CSV').click()
 stock=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert stock[2][1]=='Ø 14' and stock[2][-1]=='228'
 assert any(row[-1]=='Grade' for row in stock) and stock[-1]==['P1']
 print('TASK RELOAD AND CUT OK')
 board.get_by_text('تجهيز الوصلات المحددة').click()
 assert t.input_value('#jointEnd')=='3'
 t.locator('#pro').get_by_text('معاينة وفحص',exact=True).click()
 assert t.locator('#pro [aria-label=J1]').count()==1
 assert t.locator('#pro [aria-label=J2]').count()==0
 t.select_option('#toolChoice',label='مراجعة التسليم')
 board.get_by_text('مراجعة الرسومات بالتتابع').click()
 assert t.locator('#pro strong').filter(has_text='P2 · 1 / 3').count()==1
 t.locator('#pro').get_by_text('→',exact=True).click()
 assert t.locator('#pro strong').filter(has_text='P1 · 2 / 3').count()==1
 print('BATCH AND QUEUE OK')
 t.select_option('#toolChoice',label='مراجعة التسليم')
 board.get_by_text('تخطيط القص حسب المرحلة').click()
 t.check('#excludePending')
 assert 'Review × 4' in t.inner_text('#stockPreview')
 t.select_option('#reviewStatus','2')
 board.locator('tr a').first.click()
 t.fill('#reviewDate','2001-01-01')
 t.select_option('#reviewState','2')
 t.get_by_text('حفظ المهمة في المشروع',exact=True).click()
 t.reload();t.click('#design');t.click('#deliveryLaunch')
 t.select_option('#reviewStatus','3')
 assert board.locator('tr a').count()==1
 t.evaluate("""()=>{
 const key='madar-frame-v1',m=JSON.parse(localStorage.getItem(key))
 m.metadata[1].grade='S355'
 localStorage.setItem(key,JSON.stringify(m))
 }""")
 t.reload();t.click('#design');t.click('#deliveryLaunch')
 t.select_option('#reviewStatus','5')
 assert board.locator('tr a').count()==1
 assert 'Test' in board.locator('tr a').inner_text()
 t.select_option('#reviewStatus','4')
 assert board.locator('tr a').count()==1
 t.select_option('#reviewStatus','3')
 assert not board.locator('tr a').count()
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 print('RECHECK AND HOLD OK')
