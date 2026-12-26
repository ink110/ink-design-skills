"""End-to-end preset selection with in-memory keys. Only synthetic screenshots and stub responses."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,os,json,base64
origin=os.getenv('ORIGIN','http://127.0.0.1:4872')+'/'
out=Path(os.getenv("REVIEW_QA",tempfile.mkdtemp()))
out.mkdir(parents=True,exist_ok=True)
secret={"qwen":"session-only-qwen","deepseek":"session-only-deepseek"}
fixture=json.loads(Path('examples/warehouse.json').read_text())
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv("WEBKIT") else pw.chromium.launch(executable_path=os.environ["BROWSER_PATH"])
 t=b.new_page(viewport=dict(width=1440,height=900),bypass_csp=bool(os.getenv("AXE_PATH")))
 t.set_default_timeout(4600)
 calls=[];errors=[]
 def handle(r):
  req=r.request
  if req.url==origin+'api/review':
   calls.append(req.post_data_json)
   r.fulfill(json=dict(report=fixture))
  elif req.url==origin+'api/models':r.fulfill(json=dict(models=[]))
  elif req.url.startswith(origin):r.continue_()
  else:errors.append('unexpected network');r.abort()
 t.route("**/*",handle)
 t.on("pageerror",lambda e:errors.append(str(e)))
 def click(op):t.locator(f'[data-op="{op}"]:visible').first.click()
 def snap(title):
  t.wait_for_timeout(200)
  t.screenshot(path=out/(title+".png"),full_page=True)
 def check(label):
  for width,height in [(320,700),(360,740),(390,844),(640,780),(820,900),(901,768),(1024,680),(1280,800),(1440,900)]:
   t.set_viewport_size(dict(width=width,height=height))
   extra=t.evaluate("""()=>[...document.querySelectorAll('html,body,#head,nav,.nav,.sourceBoard,.setupBody,.boardHead,.checks,.gallery,.sampleCard,.modelLine,.modelEdit,.editActions,.brandPicks,.formBottom,.actions,.reviewDesk,.tools,.toggle,.foot,.seg,.details,.handle')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.nodeName,e.clientWidth,e.scrollWidth])""")
   if extra:errors.append((label,width,extra))
  if os.getenv('AXE_PATH'):
   if not t.evaluate('!!window.axe'):t.add_script_tag(content=Path(os.environ["AXE_PATH"]).read_text())
   t.wait_for_timeout(180)
   issues=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(r=>[r.id,r.nodes[0].target,r.nodes[0].failureSummary])""")
   if issues:errors.append([label,issues])
 t.goto(origin);click('new');t.wait_for_selector('.workForm')
 assert t.evaluate("provider.kind")=="qwen"
 check('new')
 snap("home")
 click("quick-1");check("credential")
 assert "DeepSeek" in t.inner_text('#dataUse')
 click("saveKey");assert "API Key" in t.inner_text(".error")
 t.fill("#modelSecret",secret["deepseek"]);click("saveKey")
 click("quick-0")
 assert t.input_value("#modelSecret")==""
 t.fill("#modelSecret",secret["qwen"]);t.press("#modelSecret","Enter")
 assert not calls
 img=base64.b64decode(t.evaluate("async()=>await dataUrl(await imageBlob('case0'))").split(',')[1])
 t.locator("#image").set_input_files(dict(name="经营看板.png",mimeType="image/png",buffer=img))
 t.wait_for_selector("#dropLabel img")
 assert t.input_value("[name=title]")=="经营看板"
 t.fill("[name=task]","对比本月销量与退款，安排投放预算。")
 t.check("[value=metrics]")
 check("loaded")
 t.locator('nav a[href="#rules"]').click();t.wait_for_selector("#cards")
 t.locator('nav a[href="#desk"]').click();t.wait_for_selector("#dropLabel img")
 assert t.is_checked("[value=metrics]") and t.input_value("[name=task]").startswith("对比")
 click("quick-1")
 t.select_option("#modelChoice",label="DeepSeek V4 Pro · 仅文字")
 t.locator("[value=review]").click()
 assert '仅支持文字' in t.inner_text(".error") and not calls
 click("quick-1");t.keyboard.press("Control+Enter");t.wait_for_selector(".reportHead")
 assert calls[0]['provider']==dict(kind="deepseek",id="deepseek-flash",key=secret['deepseek'])
 assert calls[0]['image'].startswith('data:image/png;base64,')
 click("models");click("quick-0");click("apiKey");click("forget")
 assert "未填密钥" in t.inner_text(".modelInfo")
 click("apiKey");t.fill("#modelSecret",secret["qwen"]);click("saveKey")
 t.locator('dialog .end [data-op=close]').click()
 click("review");t.wait_for_selector(".reportHead")
 assert len(calls)==2 and calls[1]['provider']==dict(kind="qwen",id="qwen3-vl-plus",key=secret['qwen'])
 assert calls[0]['image']==calls[1]['image']
 assert calls[0]['task']==calls[1]['task']
 click('export')
 with t.expect_download() as download:click('save')
 exported=download.value.path().read_text()+t.evaluate('JSON.stringify(localStorage)+JSON.stringify(sessionStorage)')
 assert all(x not in exported for x in secret.values())
 t.keyboard.press("Escape")
 t.goto(origin+"?fresh=1#new");t.wait_for_selector(".workForm")
 assert t.evaluate("provider.kind")=="qwen"
 assert "未填密钥" in t.inner_text(".modelInfo")
 t.fill('[name=task]', '在库存不足时如何安排下一次发货？')
 t.locator("[value=review]").click();assert len(calls)==2
 assert t.input_value('#modelSecret')==''
 t.select_option("#modelChoice",label="DeepSeek V4 Pro · 仅文字")
 t.fill("#modelSecret",secret["deepseek"])
 t.locator("[value=review]").click();t.wait_for_selector(".reportHead")
 assert len(calls)==3 and calls[-1]['provider']['id']=="deepseek-v4-pro" and not calls[-1]['image']
 click("new");click("pick-case0");t.wait_for_selector(".finding")
 t.locator('.pin[data-op="issue-1"]').hover()
 assert t.locator('.finding[data-id="1"].paired').count()
 t.locator('.stage').dblclick(position=dict(x=60,y=120));assert t.inner_text('.zoom')=="175%"
 click("fit");click("compare");t.wait_for_selector(".wipeSlide");check("slider")
 t.locator('.wipeSlide').focus();t.keyboard.press("ArrowRight")
 assert t.input_value(".wipeSlide")=="51" and not t.locator('.pin').count()
 snap("overlay")
 click('before')
 assert t.locator('.pin').count()==4
 t.set_viewport_size(dict(width=390,height=844));click("new")
 click("more");t.locator('dialog [data-op=help]').click()
 assert t.locator('dialog[open] ol').count()
 t.keyboard.press("Escape");click("settings")
 assert t.evaluate('document.activeElement.name')=='task'
 assert len(calls)==3
 print('presets, keys, image / text gating, switching, draft, export, overlay, mobile, accessibility',errors)
 assert not errors
 b.close()
