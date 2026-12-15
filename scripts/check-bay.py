from playwright.sync_api import sync_playwright
import os,json,zipfile
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for page,title in [('index','كمرة بين عمودين'),('en','Beam between columns'),('he','קורה בין עמודים')]:
  t=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  t.set_default_timeout(3500);t.on('pageerror',lambda e: print(e))
  t.goto('http://127.0.0.1:8066/'+page+'.html')
  t.evaluate("""()=>localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts:[[0,0,0,0,.4,4,.4],[0,6,0,0,.6,4,.4]],metadata:[{mark:1},{mark:2}],angles:[0,0]}))""")
  def model():return json.loads(t.evaluate("localStorage.getItem('madar-frame-v1')"))
  def tool():
   t.click('#proLaunch');t.select_option('#toolChoice',label=title)
  t.click('#design');tool()
  assert t.is_enabled('#bayApply'),t.inner_text('#pro')[-200:]
  t.tap('#bayCheck')
  t.locator('#bayForm input').nth(2).fill('20')
  t.locator('#pro details summary').last.click()
  t.evaluate('''()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:{availability:async()=>'available',create:async()=>({prompt:async()=> 'P2 P1',destroy:()=>{}})}})''')
  t.locator('#pro details input').last.fill({'index':'اربط 2 و1','en':'connect 2 and 1','he':'חבר 2 ו1'}[page])
  t.click('#baySuggest')
  assert 'AI · P2' in t.inner_text('#pro')
  t.evaluate('()=>delete window.LanguageModel')
  t.locator('#pro details input').last.fill('P2 P1')
  t.tap('#baySuggest')
  assert len(model()['parts'])==2
  with t.expect_download() as dl:t.click('#bayPack')
  with zipfile.ZipFile(dl.value.path()) as z:
   assert b'5460' in z.read('schedule.csv') and z.read('elevation-mm.dxf').count(b'LINE')==16
   assert json.loads(z.read('review.json'))['plan']['a']==2
  t.tap('#bayApply')
  data=model()
  assert len(data['parts'])==5 and abs(data['parts'][2][4]-5.46)<1e-9
  assert all(r['fitBeam'] and r['host']==3 for r in data['metadata'][3:])
  t.click('#design');tool()
  assert t.is_disabled('#bayApply')
  t.keyboard.press('Escape');t.keyboard.press('Control+z');assert len(model()['parts'])==2
  print(page,'bay, package, follow, duplicate and undo passed')
  t.close()
