"""Browser integration test. No data leaves loopback. Responses in this test are fixtures."""
import base64,json,os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.getenv('REVIEW_QA',tempfile.mkdtemp()));root.mkdir(exist_ok=True,parents=True)
url=os.getenv('ORIGIN','http://127.0.0.1:4872')+'/'
fixture=json.loads(Path('examples/warehouse.json').read_text())
secret='temporary-session-secret'
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('WEBKIT') else pw.chromium.launch(executable_path=os.environ['BROWSER_PATH'])
 t=b.new_page(viewport=dict(width=1440,height=935),bypass_csp=bool(os.getenv('AXE_PATH')))
 errors=[];calls=[]
 t.on("pageerror",lambda e:errors.append(str(e)));t.set_default_timeout(3500)
 def api(route):
  d=route.request.post_data_json
  calls.append(d)
  if 'prior' in d:
   assert d['image']!=calls[0]['image']
   if len(calls)==4:assert d['original']==calls[0]['image']
   else:assert calls[0]['image'] not in json.dumps(d)
   assert len(d['prior'])==4 and d['provider']['kind']=='ollama'
   report=dict(summary='第一项可直接辨别，另三项仍需核实。',verify='正确完成率与误操作率。',checks=[dict(id=str(i+1),verdict=v,evidence='对应区域与文字证据',next='复查相同条件的结果') for i,v in enumerate(['已改善','部分改善','仍存在','无法判断'])])
   if len(calls)==2:report['checks'].pop()
  else:report=fixture
  route.fulfill(json=dict(report=report))
 t.route('**/api/review',api)
 t.route('**/api/models',lambda r:r.fulfill(json=dict(models=[dict(kind='ollama',id='local-vision-32b',vision=True),dict(kind='ollama',id='text-only',vision=False)])))
 t.goto(url)
 def click(op):t.locator('[data-op="'+op+'"]').first.click()
 def shot(title):t.screenshot(path=str(root/(title+'.png')),full_page=True)
 def upload(f):
  t.locator('#image').set_input_files(f);t.wait_for_selector('#dropLabel img')
 def assess(name):
  for w in [320,390,768,900,1024,1440]:
   t.set_viewport_size(dict(width=w,height=900))
   over=t.evaluate('''()=>[...document.querySelectorAll("html,body,header,nav,.nav,dialog[open],.modalBody,.tools,.intro,.reportHead,.reportFoot,.foot,.toggle,.details,.handle,.line,.rowMeta,.actions,.viewer,.checks,.report,.desk,.choices,.library,.modelLine,.modelEdit,.compareImages,.reviewPair")].filter(e=>e.scrollWidth>e.clientWidth+1 && e.clientWidth>0).map(e=>[e.className||e.tagName,e.scrollWidth,e.clientWidth])''')
   if over:errors.append([name,w,over])
  if os.getenv('AXE_PATH'):
   if not t.evaluate("!!window.axe"):t.add_script_tag(content=Path(os.environ["AXE_PATH"]).read_text())
   v=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(r=>[r.id,r.nodes[0].target,r.nodes[0].failureSummary])""")
   if v:errors.append((name,v))
 def generate(flag):
  data=t.evaluate("async f=>await dataUrl(await imageBlob('case1',f))",flag)
  return dict(name='仓库.png',mimeType='image/png',buffer=base64.b64decode(data.split(',')[1]))
 old,new=generate(False),generate(True)
 click('new');upload(old)
 t.locator('#modelChoice').select_option(index=2)
 t.locator('#brief [value=review]').click()
 assert '仅支持文字' in t.locator('.error').inner_text() and not calls
 click('addModel');assess('addModel')
 t.fill('#modelBase','https://vision.example/v1');t.fill('#modelId','vision-a');t.fill('#modelSecret',secret);click('persistModel')
 assert secret not in t.evaluate('JSON.stringify(localStorage)')
 assert 'vision.example' in t.locator('#dataUse').inner_text()
 assert t.locator('#dropLabel img').count()==1
 t.locator('#brief [value=review]').click()
 t.wait_for_selector('.reportHead');assert calls[0]['provider']['key']==secret
 click('done');assert t.evaluate('p.done')==[0]
 click('revision');upload(old);t.locator('#brief [value=review]').click()
 assert '与原稿完全相同' in t.locator('.error').inner_text() and len(calls)==1
 upload(new);t.locator('#modelChoice').select_option(index=1);assess('revision');shot('revision')
 t.locator('#brief [value=review]').click();t.wait_for_selector('.reviewState[role=alert]')
 assert '复核' in t.locator('.report').inner_text() and not t.evaluate('!!p.revision')
 click('review');t.wait_for_selector('dialog[open] .reviewPair')
 assert len(calls)==3 and t.locator('.reviewPair').count()==4 and t.evaluate('p.done')==[0]
 click("overlay")
 t.locator(".sideBySide input").focus()
 t.keyboard.press("ArrowLeft")
 assert t.locator(".sideBySide input").input_value()=="49"
 assert t.locator(".compareImages").is_hidden()
 shot("wipe")
 click("parallel")
 assert t.locator(".compareImages").is_visible()
 t.locator('.reviewNote summary').first.click()
 t.locator('.reviewNote select').first.select_option(label='部分改善')
 t.locator('.reviewNote input').first.fill('仅验证了图面')
 assert t.evaluate('Ink.md(p).includes("仅验证了图面")')
 assess('results');shot('results')
 t.keyboard.press('Escape');assess('desk')
 assert t.evaluate('Ink.md(p).includes("改稿复核")&&!Ink.md(p).includes("data:image/")')
 click('export')
 with t.expect_download() as download:click('save')
 path=root/'roundtrip.ink.json';download.value.save_as(path)
 assert secret not in path.read_text() and 'vision.example' not in path.read_text()
 t.reload();click('new');t.locator('#open').set_input_files(str(path));t.wait_for_selector('.reportHead')
 click('revision');t.wait_for_selector('dialog[open] .reviewPair')
 assert len(calls)==3 and t.locator('.reviewPair').count()==4 and t.evaluate('p.done')==[0]
 assert t.locator('.reviewNote input').first.input_value()=='仅验证了图面'
 assert t.locator('.reviewNote select').first.input_value()=='部分改善'
 assert t.locator('.outcome').first.inner_text()=='已改善'
 click('newRevision');upload(new);t.check('#dual')
 t.locator('#brief [value=review]').click()
 t.wait_for_selector('dialog[open] .reviewPair')
 assert t.evaluate('p.revision.dual') and len(calls)==4
 assert t.evaluate('projects.some(q=>q.revision?.notes?.[0]?.reason==="仅验证了图面")')
 t.keyboard.press('Escape');click('models');t.locator('#modelChoice').select_option(index=3)
 assert t.input_value('#modelSecret')==''
 click('removeModel');assert 'vision.example' not in t.evaluate('JSON.stringify(localStorage)')
 print('two models, privacy, unchanged image, incomplete report, retry, restore, 4 verdicts, sizes and accessibility',errors)
 assert not errors,errors
 b.close()
