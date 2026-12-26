"""First entry, gallery modes, navigation, and rule library. No generation or external data."""
import os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.getenv('ORIGIN','http://127.0.0.1:4872')+'/'
out=Path(os.environ.get("REVIEW_QA",tempfile.mkdtemp()))
out.mkdir(parents=True,exist_ok=True)
errors=[]
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('WEBKIT') else pw.chromium.launch(executable_path=os.environ['BROWSER_PATH'])
 t=b.new_page(viewport=dict(width=1280,height=800),bypass_csp=bool(os.getenv('AXE_PATH')), reduced_motion="reduce")
 t.set_default_timeout(4200)
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('request',lambda r:errors.append(('unexpected',r.url[:80])) if (r.method=='POST' and (r.url!=origin+'api/models' or r.post_data!='{}')) or r.url.startswith('http') and not r.url.startswith(origin) else None)
 t.route('**/api/review',lambda r:r.abort())
 t.route('**/api/models',lambda r:r.fulfill(json=dict(models=[])))
 def click(op):t.locator('[data-op="'+op+'"]:visible').first.click()
 def goHome():
  t.locator('.brand').click()
  t.wait_for_selector('.coverHero')
 def check(label):
  for w in [320,350,375,390,430,600,660,661,716,768,820,899,900,901,980,1001,1024,1160,1179,1180,1280,1440,1920]:
   t.set_viewport_size(dict(width=w,height=700 if w<500 or w==1280 else 850))
   issue=t.evaluate("""()=> {
   const over = [...document.querySelectorAll('html,body,header,.nav,nav,.actions,.pitch,.heroActions,.ruleShelf,.caseBar,.pieceName,.viewSwitch,.resultsHead,.ruleResults,#cards,.workForm,.gallery,.previews,.sourceBoard')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+1).map(x=>[x.className||x.tagName,x.scrollWidth,x.clientWidth])
   const rect=q=>document.querySelector(q)?.getBoundingClientRect();
   for(const [left,right] of [['.brand','nav'],['nav','#head .actions'],['.brand','#head .actions'],['.goReview','.tryExample']]){const a=rect(left),d=rect(right);if(a?.width&&d?.width&&a.right>d.left+1) over.push([left,right,a.right-d.left])}
   const go=rect('.goReview');if(go && go.bottom>innerHeight)over.push('hidden CTA');
   const up=rect('.uploadButton'), gal=rect('.gallery');if(up&&gal&&up.bottom>gal.top)over.push('overlap')
   const art=rect('.heroArt img');if(art&&art.right>innerWidth+1)over.push('art offscreen');
   return over}""")
   if issue:errors.append([label,w,issue])
  for w in (390,1440):
   t.set_viewport_size(dict(width=w,height=900))
   if os.getenv('AXE_PATH'):
    if not t.evaluate('!!window.axe'): t.add_script_tag(content=Path(os.environ["AXE_PATH"]).read_text())
    issues=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(r=>[r.id,r.nodes[0].target,r.nodes[0].failureSummary])""")
    if issues:errors.append([label,w,issues])
 def images():
  t.wait_for_function("Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)")
 t.goto(origin);images();check("home")
 assert t.locator('h1').text_content().endswith(('交互原型。','高保真稿。'))
 assert not t.locator('#brief').count()
 t.locator('.goReview').press('Enter');t.wait_for_selector(".workForm");check('compose')
 t.fill('[name=task]',"检查活动报名的账号权限和超时恢复")
 t.go_back();t.wait_for_selector('.atCover')
 assert '继续草稿' in t.inner_text('.goReview')
 t.go_forward();t.wait_for_selector('#brief')
 assert t.input_value('[name=task]').startswith('检查活动')
 goHome()
 for mode in range(3):
  click('mode-'+str(mode))
  if mode:check('gallery'+str(mode))
  for i in (0,2,1):
   click('exhibit-'+str(i))
   t.wait_for_selector('.reportHead')
   assert t.evaluate('p.id')=='case'+str(i)
   if mode==0:
    assert t.locator('.pin').count() in [3,4]
    t.locator('.pin').last.click()
    assert t.locator('.finding.active').get_attribute('data-id')==str(t.locator('.pin').count()-1)
   if mode==1:
    t.locator('.wipeSlide').press('ArrowRight')
    assert t.input_value('.wipeSlide')!='50'
   if mode==2:
    assert t.input_value('#designKind')==['dashboard','list','offer'][i]
    t.locator('[data-proto=tabb]').click()
    t.keyboard.press('Escape')
   t.go_back();t.wait_for_selector('.coverHero')
   assert t.locator(f'[data-op=mode-{mode}]').get_attribute('aria-pressed')=='true'
 print('9 examples, back/forward and no AI requests',flush=True)
 click('browse-identity');t.wait_for_selector('#cards')
 assert t.locator('.card').count()==29
 click('layoutList');check('ruleList')
 click('layoutGrid');check('ruleGrid')
 click('useScene')
 assert t.input_value('#scene')=='identity'
 assert t.input_value('[name=task]').startswith('检查活动')
 goHome()
 t.set_viewport_size(dict(width=390,height=850));click('more');click('goRules')
 t.select_option('#pickTopic','identity')
 assert t.locator('.card').count()==8
 click('rule-K01');t.keyboard.press('Escape')
 goHome();t.locator('.heroActions .tryExample').click()
 t.wait_for_selector('.report');assert t.inner_text('h1').startswith('电商')
 goHome();click('more');click('goDesk');t.wait_for_selector('.report')
 t.context.set_offline(True)
 t.goto(Path("Ink Design Skills.html").resolve().as_uri());images()
 assert '离线' in t.inner_text('.byline')
 t.locator('.goReview').click();assert t.locator('dialog #brief').is_visible()
 t.keyboard.press("Escape")
 click("mode-2");click("exhibit-1")
 assert t.locator('.px').is_visible()
 print('offline, deep navigation, rule modes, scene, mobile menu, accessibility',errors)
 assert not errors,errors
