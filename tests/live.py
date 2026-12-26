"""Set REAL_REVIEW=1 to send one synthetic screenshot through the local Codex CLI."""
import os,json,sys,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.getenv('REVIEW_QA',tempfile.mkdtemp()));root.mkdir(exist_ok=True,parents=True)
origin=os.getenv('ORIGIN','http://127.0.0.1:4871')
real=os.getenv('REAL_REVIEW')=='1'
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv("WEBKIT") else pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
 t=b.new_page(viewport={'width':1380,'height':928});t.set_default_timeout(4300)
 failures=[]
 t.on('pageerror',lambda e:failures.append(str(e)))
 t.on('console',lambda m:print(m.text) if m.type=='error' else None)
 count=[]
 def intercept(route):
  if route.request.method=='POST':
   payload=route.request.post_data_json
   count.append(payload)
   assert payload['image'].startswith('data:image/png;base64,')
   assert payload['task'] and payload['title']
   if not real:
    if len(count)==1: route.fulfill(status=502,json={'error':'测试网络失败'});return
    if len(count)==3:route.fulfill(status=503,json={'error':'模型临时不可用'});return
    route.fulfill(json={'report':json.loads(Path('examples/warehouse.json').read_text())});return
  route.continue_()
 t.route('**/api/review',intercept)
 t.goto(origin+'/')
 def click(op):t.locator('[data-op="'+op+'"]').first.click()
 def shot(label):t.screenshot(path=str(root/(label+'.png')),full_page=True)
 # Draw the sample interface and convert the SVG to an ordinary PNG.
 src=t.evaluate('''async()=>await dataUrl(await imageBlob('case2'))''')
 import base64
 file=dict(name='design.png',mimeType='image/png',buffer=base64.b64decode(src.split(',')[1]))
 click('new')
 t.select_option('#modelChoice',index=0)
 t.locator('#image').set_input_files(file);t.wait_for_selector('#dropLabel img')
 if real:
  t.locator('[value=trust]').check()
 shot('choose')
 assert not count
 t.locator('#brief [value=review]').click()
 if not real:
  t.wait_for_selector('.reviewState[role=alert]');assert '测试网络失败' in t.locator('.report').inner_text()
  assert t.locator('.artboard img').count()==1
  click('review')
 else:
  t.wait_for_selector('.reviewState');shot('started');print('request sent')
 t.wait_for_selector('.reportHead,.reviewState[role=alert]',timeout=190000)
 shot('reviewed')
 assert t.locator('.finding').count()>0,t.locator('.report').inner_text()
 assert t.locator('.artboard img').count()==1
 assert t.locator('.pin').count()>0
 assert t.locator('[data-op=import]').count()==0
 print('AI result',t.locator('.finding strong').all_inner_texts(),t.locator('.pin').count())
 if real:
  assert len(count)==1
  assert any(x in t.locator('.report').inner_text() for x in ['试用','会员','订阅','费用'])
 else:
  click('review');t.wait_for_selector('.reviewState[role=alert]');click('previous')
  assert t.locator('.finding').count()==4
  click('review');t.wait_for_selector('.reportHead')
  assert t.evaluate('projects.some(q=>q.title.includes("历史"))')
  click('new')
  t.locator('#image').set_input_files(file);t.wait_for_selector('#dropLabel img')
  t.locator('#brief [type=submit]').first.click()
  assert len(count)==4
  print('retry, snapshot, no auto-send: pass')
 print('errors:',failures)
 assert not failures
 b.close()
