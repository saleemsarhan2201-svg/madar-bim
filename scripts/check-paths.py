from playwright.sync_api import sync_playwright
import os,json,zipfile
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for page,title,mat,cloud in [('index','مسارات ثلاثية الأبعاد','تسليح البلاطة بطبقتين','نقاط المسح XYZ'),('en','3D paths','Two-layer slab reinforcement','XYZ point cloud'),('he','מסלולי תלת־ממד','זיון תקרה בשתי שכבות','ענן נקודות XYZ')]:
  t=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  errors=[]
  t.set_default_timeout(3500);t.on('pageerror',lambda e:errors.append(str(e)))
  t.goto('http://127.0.0.1:8066/'+page+'.html')
  t.evaluate("""()=>localStorage.setItem('madar-frame-v1',JSON.stringify({version:2,parts:[[3,0,0,0,4,.25,5]],metadata:[{mark:1}],angles:[25]}))""")
  def model():return json.loads(t.evaluate("localStorage.getItem('madar-frame-v1')"))
  def tool(label):
   t.tap('#design');t.get_by_text(label,exact=True).tap()
  tool(title)
  t.fill('#path-points','1,0,0\n1,0,0');assert t.is_disabled('#pathApply')
  t.fill('#path-points','0,0,0\n4,0,0\n4,0,4')
  t.select_option('#path-corner','round');assert t.is_enabled('#pathApply')
  t.fill('#path-trim','5000');assert t.is_disabled('#pathApply')
  t.fill('#path-trim','1000');t.select_option('#path-corner','chamfer');assert t.is_enabled('#pathApply')
  t.select_option('#path-mode','helix')
  t.fill('#path-sweep','360')
  t.select_option('#path-profile','IPE 200')
  with t.expect_download() as dl:t.tap('#pathDXF')
  assert dl.value.path().read_text().count('LINE')==24
  t.tap('#pathApply')
  a=model();assert len(a['parts'])==25 and all(p[7]=='IPE 200' for p in a['parts'][1:])
  assert len(set(p['group'] for p in a['metadata'][1:]))==1
  tool(mat)
  for id,val in [('cover','30'),('dia','12'),('step','180')]:t.fill('#path-'+id,val)
  t.tap('#matAdd');a=model();assert len(a['parts'])==27 and a['angles'][-2:]==[25,25]
  t.keyboard.press('Control+z');assert len(model()['parts'])==25
  t.keyboard.press('Control+y');assert len(model()['parts'])==27
  t.reload();tool(cloud)
  t.set_input_files('#cloudFile',{'name':'points.xyz','mimeType':'text/plain','buffer':b'1 2 3\n3 4 5'})
  t.tap('#cloudApply');t.wait_for_selector('#cloudApply',state='hidden')
  assert len(model()['parts'])==27 and not errors,errors
  print(page,'paths, DXF, rebar, undo, reload and cloud passed')
  t.close()
