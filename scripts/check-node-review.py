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
 t.click('#design');t.click('#proLaunch')
 t.select_option('#toolChoice',label='تحليل الإطار 3D')
 def press(s):t.locator('#pro').get_by_text(s,exact=True).last.click()
 t.locator("#pro input").first.fill("601");press("تحديث العقد")
 f=t.locator('#pro form input[type=number]:enabled')
 for i,v in enumerate(['200','0.3','10','1','100','100','5','1']):f.nth(i).fill(v)
 press('تكرار قيم أول منسوب')
 t.locator('#pro summary').filter(has_text='CQC').click()
 t.select_option('#modalMethod','complete')
 t.check('#resumeFlex')
 for key in ['#saCurve','#verticalCurve']:t.fill(key,'0 0.4\n100 0.4')
 # Arm pause immediately so even a tiny fixture stops at its first commit.
 t.evaluate('''()=>{
  const observer=new MutationObserver(()=>{
   const p=document.querySelector('#pauseCheckpoint')
   if(p){p.checked=true;observer.disconnect()}
  })
  observer.observe(document.body,{childList:true,subtree:true})
 }''')
 press('حساب الطيف')
 press('استئناف الحساب')
 for axis in 'XYZ':
  t.select_option('#massAxis',axis)
  t.select_option('#modeChart','spectrum')
  t.locator('#modeCanvas').click(position={'x':1,'y':40})
  assert t.input_value('#massMode')=='81'
  t.select_option('#modeChart','mass')
  press('90%')
  assert int(t.input_value('#massMode'))>0
  t.fill('#massMode','1')
  assert 'Hz' in t.locator('#massMode').evaluate('e=>e.closest("details").innerText')
 t.click('#columnReview > summary')
 selected=t.inner_text('#columnSelection')
 plan=t.locator('#columnPlan')
 dims=plan.bounding_box()
 plan.click(position={'x':dims['width']/2,'y':dims['height']*208/480})
 assert selected!=t.inner_text('#columnSelection')
 t.select_option('#columnLevel',index=0)
 assert t.inner_text('#columnSelection')
 t.fill('#columnLimit','0')
 with t.expect_download() as dl:press('Columns · CSV')
 columns=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert len(columns)>4
 print('columns',len(columns)-4,columns[4])
 t.fill('#columnNode',columns[4][0])
 with t.expect_download() as dl:press('Columns · CSV')
 filtered=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert filtered[4:] and all(columns[4][0] in r[:2] for r in filtered[4:])
 t.click('#ec8Review > summary')
 t.select_option('#driftCategory','0.5')
 t.fill('#qdX','2');t.fill('#qdZ','3');t.fill('#driftNu','1.2')
 assert t.locator('#ec8Review button').count()==0
 t.fill('#driftNu','0.5')
 with t.expect_download() as dl:press('EC8 · CSV')
 limits=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert len(limits)==7
 for r in limits[4:]:
  assert abs(float(r[3])-float(r[1]))<1e-10 and abs(float(r[4])-float(r[2])*1.5)<1e-10
 print('EC8',limits[4])
 field=t.locator('#reviewNode')
 field.fill('9999')
 assert not field.evaluate('e=>e.checkValidity()')
 field.fill('12')
 print(field.evaluate('e=>e.closest("details").innerText'))
 t.fill('#driftLimit','0.001')
 for s in ['Mass · CSV','Node · CSV','XZ · CSV','Full XYZ · CSV']:
  with t.expect_download() as dl:press(s)
  rows=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
  print(s,len(rows),rows[2])
  if s.startswith('Mass'):
   assert len(rows)==6+3*81
   for i in range(3):
    assert rows[2+i][0]=='XYZ'[i] and abs(float(rows[2+i][2])-100)<1e-5
    assert int(rows[2+i][3])==next(int(r[1]) for r in rows[6:] if r[0]=='XYZ'[i] and float(r[6])>=90)
  if s.startswith('Node'):assert rows[2][0]=='12'
  if s.startswith('Full'):assert ['INDEPENDENT COMPONENT MAXIMA'] in rows
 assert t.locator('#pro').evaluate('e=>e.scrollWidth<=e.clientWidth')
 press('حساب الطيف')
 with t.expect_download() as dl:press('Full XYZ · CSV')
 rows=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert [r[0] for r in rows if r and r[-1]=='RESTORED']==['X','Y','Z']
 t.fill('#verticalCurve','0 0.2\n100 0.2')
 assert not t.inner_text('#responseState')
 press('حساب الطيف')
 with t.expect_download() as dl:press('Full XYZ · CSV')
 rows=list(csv.reader(io.StringIO(dl.value.path().read_text(encoding='utf-8-sig'))))
 assert [r[0] for r in rows if r and r[-1]=='RESTORED']==['X','Z']
 assert [r[0] for r in rows if r and r[-1]=='COMPUTED']==['Y']
