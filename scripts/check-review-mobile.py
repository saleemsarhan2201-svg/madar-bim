from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(5000)
 t.goto('http://127.0.0.1:8066/')
 t.evaluate("""async()=>{
 document.documentElement.lang='en'
 const {studio}=await import('/studio.js')
 window.actions={}
 const p=Object.assign([4,0,0,0,.3,.2,.01,null,[0,0,0,300,200,10]],{grade:'S235',mark:1,holes:[[0,0,20]]})
 studio({action:(k,v)=>actions[k]=v,get:()=>[p],pack:()=>'{}',download:(ext,data)=>window.report=data})
 actions['Large project viewer']()
 }""")
 dlg=t.locator('dialog[open]').last
 dlg.locator('input[type=file]').set_input_files({'name':'parts.csv','mimeType':'text/csv','buffer':b'mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change\nP1,0,900000.001,0,0,1,1,1,2,-,added\nP2,1,900000.002,3,0,1,1,1,3,-,modified\nP3,,,,,,,,,,removed'})
 dlg.get_by_text('2 / 2 × P').wait_for()
 dlg.locator('select').nth(2).select_option('modified')
 dlg.get_by_text('Apply',exact=True).click()
 dlg.get_by_text('1 / 2 × P').wait_for()
 dlg.get_by_text('Visible CSV').click()
 assert '900000.002' in t.evaluate('report') and 'P1,' not in t.evaluate('report')
 dlg.get_by_text('Removed CSV',exact=False).click()
 assert t.evaluate('report').endswith('P3')
 dlg.locator('button').first.click()
 t.evaluate("actions['Plate fabrication review']()")
 dlg.locator('summary').first.click()
 dlg.locator('svg circle').wait_for()
 dlg.locator('button').first.click()
 t.evaluate("async()=>{(await import('/frameExample.js')).example((a,e)=>e)}")
 dlg.get_by_text('Solve case',exact=True).click()
 dlg.get_by_text('Load–displacement plot SVG').wait_for()
 assert not errors,errors
 print('mobile: WebGL filters, CSV, plate plot, Newton worker and chart passed')
 b.close()
