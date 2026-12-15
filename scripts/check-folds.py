from playwright.sync_api import sync_playwright
import os,json,zipfile
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for page,title in [('index','صفائح مطوية'),('en','Bent plates'),('he','פלטות מכופפות')]:
  t=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  t.set_default_timeout(3000);t.on('pageerror',lambda e:print(e))
  t.goto('http://127.0.0.1:8066/'+page+'.html')
  t.evaluate("""()=>localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts:[],angles:[]}))""")
  def model():return json.loads(t.evaluate("localStorage.getItem('madar-frame-v1')"))['folds']
  def tool():
   t.tap('#design');t.get_by_text(title,exact=True).tap()
  tool()
  t.fill('#fold_turns','90')
  assert t.is_disabled('#foldSave')
  t.fill('#fold_turns','90,-90')
  for ext,word in [('DXF','BEND_DOWN'),('CSV','Allowance_mm')]:
   with t.expect_download() as dl:t.tap('#fold'+ext)
   assert word in dl.value.path().read_text()
  t.tap('#foldSave')
  assert model()[0]['turns']==[90,-90]
  t.reload();tool()
  t.select_option('#foldPanel > select','0');t.fill('#fold_t','5');t.tap('#foldSave')
  assert model()[0]['t']==5
  tool();t.select_option('#foldPanel > select','0')
  t.tap('#mirrorB')
  assert t.input_value('#fold_turns')=='-90,90'
  with t.expect_download() as dl:t.tap('#sheetB')
  import xml.etree.ElementTree as ET
  assert ET.parse(dl.value.path()).getroot().tag.endswith('svg')
  t.tap('#mirrorB')
  t.tap('#foldPanel details:last-of-type summary');t.tap('#copiesB')
  assert [a['z'] for a in model()]==[0,1,2]
  tool()
  for button,token in [('listB','FP-1 FP-2 FP-3,3'),('objB','o FP-3')]:
   with t.expect_download() as dl:t.tap('#'+button)
   assert token in dl.value.path().read_text()
  t.tap('#foldPanel > button:first-of-type')
  t.tap('#design')
  for i in range(3):
   tool();t.select_option('#foldPanel > select','0');t.tap('#foldDelete')
  assert not model()
  print(page,'OK');t.close()
