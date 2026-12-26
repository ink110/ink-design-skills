"""Studio integration on simulated content. All model calls are intercepted."""
import os,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('REVIEW_QA',tempfile.mkdtemp()));out.mkdir(parents=True,exist_ok=True)
origin=os.getenv("ORIGIN","http://127.0.0.1:4872")
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('WEBKIT') else pw.chromium.launch(executable_path=os.environ['BROWSER_PATH'])
 t=b.new_page(viewport=dict(width=1440,height=990),bypass_csp=bool(os.getenv('AXE_PATH')))
 failures=[];calls=[]
 t.on("pageerror",lambda e:failures.append(str(e)));t.set_default_timeout(4000)
 reply={}
 def capture(route):
  data=route.request.post_data_json
  calls.append(data)
  if len(calls)==1:route.fulfill(status=502,json=dict(error='模型暂未返回'))
  else:route.fulfill(json={'report':reply})
 t.route('**/api/review',capture)
 t.route('**/api/models',lambda r:r.fulfill(json=dict(models=[dict(kind='ollama',id="qwen-demo",vision=True)])))
 t.goto(origin+"/#new")
 def click(op):t.locator(f'[data-op="{op}"]:visible').first.click()
 def st(op):t.locator(f'[data-studio="{op}"]').click()
 def pr(op):t.locator(f'[data-proto="{op}"]').last.click()
 def check(name):
  for width in (320,390,768,920,1440):
   t.set_viewport_size(dict(width=width,height=900))
   extra=t.evaluate("""()=>[...document.querySelectorAll("html,dialog[open],.designHost,.designControls,.designCall,.px,.px-frame,.px-grid,.px-top,.px-panel,.px-actions,.px-metrics,.scopeLine,.checks,.sceneTabs,.libraryBody")].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+1).map(x=>[x.className||x.tagName,x.scrollWidth,x.clientWidth])""")
   if extra:failures.append((name,width,extra))
  if os.getenv("AXE_PATH"):
   if not t.evaluate("!!window.axe"):t.add_script_tag(content=Path(os.environ['AXE_PATH']).read_text())
   t.wait_for_timeout(195)
   found=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(r=>[r.id,r.nodes[0].target,r.nodes[0].failureSummary])""")
   if found:failures.append((name,found))
 t.wait_for_function("provider.kind==='ollama'")
 t.fill('[name=task]','正在填写的活动文案')
 t.select_option('#scene','ads');assert t.locator('.checks input:checked').count()==4
 click('expandFocus');assert t.locator('.checks input:visible').count()==20
 t.locator('[value=motion]').check();assert t.input_value('#scene')=='custom'
 t.locator('nav a[href="#rules"]').click();click('scene-identity')
 assert t.locator('.card').count()==29
 t.fill('.search input','皇冠');click('rule-K01')
 assert t.locator('.caseSource').count()==1
 click("useTopic-identity");assert t.is_checked('input[value=identity]') and t.input_value('[name=task]')=='正在填写的活动文案'
 click('pick-case1');click('design');t.locator('[data-sheet=prototype]').click();check('list')
 assert len(calls)==0
 st('original');assert t.locator('.designOriginal').is_visible()
 st('original')
 assert t.locator('[data-proto=row2]').is_disabled()
 pr('all');assert '已选 2' in t.inner_text('.px-count')
 pr('next');assert t.locator('.px-recap').count()==2
 pr('back');pr('filter2');assert t.locator('[data-proto=next]').is_disabled()
 pr('tabb');check('listB')
 st('edit');t.fill('[name=heading]','方案二 · 自定义')
 t.locator('.designEdit [type=submit]').click()
 assert t.inner_text('.px h2')=='方案二 · 自定义'
 for kind in ['form','offer','detail','campaign','dashboard']:
  t.select_option('#designKind',kind);check(kind)
  if kind=='form':
   pr('next');assert t.inner_text('.px-error')
   for i in range(3):t.fill(f'[data-field="{i}"]','值'+str(i));pr('next')
   assert t.locator('.px-recap').count()==3
  else:pr('pick1');pr('next')
  pr('commit');assert '未提交' in t.inner_text('.px-final')
  pr('reset')
 st("generate")
 t.wait_for_selector('.designStatus:not(:empty)')
 assert t.input_value('#designKind')=='dashboard'
 reply.update(t.evaluate('Drafts.seed(p,"list")'))
 reply['a']['note']='新内容 <b>测试</b>'
 st('generate');t.wait_for_selector('.px-badge:text("AI 草案")')
 assert len(calls)==2 and len(calls[1]['design'])==3 and 'image' in calls[1]
 pr('taba');assert '<b>' in t.inner_text('.px-note')
 with t.expect_download() as dl:st('export')
 file=out/'prototype.html';dl.value.save_as(file)
 assert 'data:image/' not in file.read_text() and 'ink-session' not in file.read_text()
 t.keyboard.press('Escape');click('export')
 with t.expect_download() as dl:click("save")
 project=out/'roundtrip.ink.json';dl.value.save_as(project)
 t.reload();click('new');t.locator('#open').set_input_files(str(project));click('done');click('design');t.locator('[data-sheet=prototype]').click()
 assert '新内容' in t.inner_text('.px-note')
 t.keyboard.press('Escape')
 t.context.set_offline(True)
 t.goto(file.resolve().as_uri());pr('tabb');pr('all');pr('next');pr('commit')
 assert '未提交' in t.inner_text('.px-final')
 t.goto(Path('Ink Design Skills.html').resolve().as_uri()+'#desk');click('design');t.locator('[data-sheet=prototype]').click();pr('tabb');pr('pick1');pr('next');pr('back')
 assert t.locator('.px').is_visible()
 print('topic, six prototypes, edit, original, offline export, retry, restore and accessibility',failures)
 assert not failures
 b.close()
