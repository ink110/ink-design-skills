"""Browser workflow with generated fixtures or prior local model responses. No external calls."""
import os,json,base64,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('REVIEW_QA',tempfile.mkdtemp()));out.mkdir(parents=True,exist_ok=True)
origin=os.getenv("ORIGIN","http://127.0.0.1:4872")
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv("WEBKIT") else pw.chromium.launch(executable_path=os.environ["BROWSER_PATH"])
 t=b.new_page(viewport=dict(width=1440,height=940),bypass_csp=bool(os.getenv("AXE_PATH")))
 t.set_default_timeout(7000)
 calls=[];issues=[];hidden=[];reply={};failB=True;family=os.getenv("FAMILY","2");data=os.environ.get("REPLAY")
 t.on("pageerror",lambda e:issues.append(str(e)))
 t.on('request',lambda req:hidden.append(req.url[:90]) if req.url.startswith("http") and not req.url.startswith(origin+"/") else None)
 def capture(route):
  global failB
  item=route.request.post_data_json
  calls.append(item)
  if 'artwork' not in item:
   route.fulfill(json={"report":review});return
  v=item["artwork"]["version"]
  if failB and v=="b":
   failB=False;route.fulfill(status=502,json={"error":"模拟失败"});return
  route.fulfill(json={"report":reply[v]})
 t.route('**/api/review',capture)
 t.route('**/api/models',lambda r:r.fulfill(json=dict(models=[dict(kind='ollama',id="qwen-demo",vision=True)])))
 def click(op):t.locator('[data-op="'+op+'"]:visible').first.click()
 def action(op):t.locator('[data-sheet="'+op+'"]:visible').first.click()
 def shot(name):
  t.evaluate('Promise.all(Array.from(document.images).map(i=>i.decode()))')
  t.mouse.move(2,2);t.wait_for_timeout(220);t.screenshot(path=out/(name+'.png'),full_page=False)
 def check(label):
  for width in (320,375,390,620,778,781,900,1024,1280,1440):
   t.set_viewport_size(dict(width=width,height=940 if width!=1280 else 720))
   t.wait_for_timeout(55)
   extra=t.evaluate("""()=>[...document.querySelectorAll('html, dialog[open],.sheetTools,.modalHead,.sheetTabs,.sheetSide,.sheetActions,.sheetConfig,.directions,.sheetRun,.sheetView,.sheetHost,.sheetInfo,.sheetSettings,.sheetChecks')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>[n.className||n.tagName,n.clientWidth,n.scrollWidth])""")
   if extra:issues.append([label,width,extra])
   if width in (390,1440):
    shot(label+str(width))
    if os.getenv('AXE_PATH'):
     if not t.evaluate('!!window.axe'):t.add_script_tag(content=Path(os.environ['AXE_PATH']).read_text())
     errs=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>[v.id,v.nodes[0].target,v.nodes[0].failureSummary])""")
     if errs:issues.append([label,width,errs])
 t.goto(origin+"/")
 t.locator('.inspectHero').hover();t.locator('.inspectHero').press("Enter")
 assert t.locator('.heroTip').is_visible()
 shot("lens")
 t.locator('.inspectHero').press("Escape");assert not t.locator('.heroTip').is_visible()
 t.locator('.inspectHero').click();t.locator('.heroTip button').click()
 t.wait_for_selector('.reportHead');t.go_back();click("mode-3")
 for i in [0,1,2]:
  click("exhibit-"+str(i))
  t.wait_for_selector('.sheetView')
  assert "内置示例" in t.inner_text('.sheetLabel')
  if i==0:check("example")
  action("pair");shot("pair"+str(i))
  for version in ("a","b"):
   action(version)
   with t.expect_download() as got:action("save")
   raw=got.value.path().read_bytes()
   assert raw.startswith(b'\x89PNG') and int.from_bytes(raw[16:20],'big')==(824 if i==2 else 2160)
  action('prototype');t.wait_for_selector('.px');action('art');t.wait_for_selector(".directions")
  t.keyboard.press("Escape");t.go_back();t.wait_for_selector('.coverHero')
 assert not calls
 # Simulate common problems in declarative image output.
 assert t.evaluate("""()=>{const a='<rect width="3" height="4"/>'.repeat(7)+'<text>Test</text>';return ['<script/>','<image href="https://example.org/p"/>','<foreignObject/>','<rect onclick="x"/>','<path fill="url(https://example.org/abc)"/>','<use/>'].every(n=>{try{Frames.clean('<svg>'+a+n+'</svg>','',10,10);return false}catch{return true}})}""")
 review=t.evaluate("scenarios["+family+"].report")
 src=t.evaluate("dataUrlFrom=>imageBlob('case'+dataUrlFrom).then(dataUrl)",family)
 for v,c in [('a','#f2ce44'),('b','#4b45e1')]:
  suffix=os.getenv("REPLAY_SUFFIX","")
  if data:reply[v]=json.loads((Path(data)/(family+v+suffix+'.json')).read_text());continue
  reply[v]=dict(title="测试 <strong>稿"+v,rationale="模拟绘制和显示",svg=f'''<svg viewBox="0 0 412 812"><image href="source" width="412" height="812"/><rect x="6" y="5" width="402" height="42" fill="{c}"/><text x="25" y="31">Design &amp; {v}</text>{'<circle cx="110" cy="22" r="8"/> '*6}</svg>''')
 click("new");t.wait_for_selector(".brandPick.selected");assert t.evaluate("provider.kind")=="ollama"
 t.locator("#image").set_input_files(dict(name="sample.png",mimeType="image/png",buffer=base64.b64decode(src.split(",")[1])))
 t.wait_for_selector("#dropLabel img")
 t.fill("[name=task]","检查信息层级与支付风险")
 t.locator('#brief [value=review]').click();t.wait_for_selector('.reportHead')
 click("design");assert t.locator(".directions img").count()==0
 check("start")
 t.select_option('#renderMethod',"qwen-image-2.0-pro");action("both")
 assert "API Key" in t.inner_text(".sheetNotice") and len(calls)==1
 assert t.locator('.sheetKey input').is_visible() and "可能计费" in t.inner_text(".sheetTarget")
 t.fill('.sheetKey input',"fake-key")
 t.select_option('#renderMethod',"draw");assert not t.input_value('.sheetKey input')
 t.select_option("#exploreB","dark")
 t.fill("#sheetNote","保留品牌色")
 action("both")
 t.wait_for_selector(".sheetNotice.warning")
 assert "模拟失败" in t.inner_text(".sheetNotice"),t.inner_text(".sheetNotice")
 assert t.evaluate('!!p.sheets.a&&!p.sheets.b')
 action("one")
 t.wait_for_selector(".directions button:nth-child(2) img,.sheetNotice.warning")
 assert t.evaluate("!!p.sheets?.b"),(t.inner_text(".sheetNotice"),issues)
 assert "exploration" not in calls[1]["artwork"] and calls[2]["artwork"]["exploration"]=="dark"
 assert [i['artwork']['version'] for i in calls[1:]]==['a','b','b']
 assert all(i['image']==src and i['artwork']['note']=='保留品牌色' and len(i['design'])==len(review['findings']) for i in calls[1:])
 assert t.evaluate('p.sheets.a.raster!==p.sheets.b.raster')
 assert not t.locator('.sheetInfo strong').count()
 t.locator('[data-sheet=b]').press("ArrowLeft")
 assert t.locator('[data-sheet=a]').get_attribute("aria-pressed")=="true"
 assert t.evaluate("document.activeElement.dataset.sheet")=="a"
 action("pair");check("result")
 action("b");action("wipe")
 t.locator("dialog .wipeSlide").press("ArrowRight");assert t.input_value("dialog .wipeSlide")=="51"
 action("in");assert "125%" in t.inner_text('.sheetZoom')
 action("fit")
 for v in ("a","b"):
  action(v)
  with t.expect_download() as dl:action('save')
  dl.value.save_as(out/(family+v+'.png'))
 t.keyboard.press('Escape');click('export')
 with t.expect_download() as dl:click("save")
 project=out/'sample.ink.json';dl.value.save_as(project)
 saved=json.loads(project.read_text())
 assert saved['sheets']['b']['raster'].startswith('data:image/png;base64,') and 'ink-session' not in project.read_text()
 t.reload();click("new");t.locator("#open").set_input_files(str(project))
 t.wait_for_selector('.reportHead');click("design")
 assert t.evaluate("p.sheets.a.raster")==saved['sheets']['a']['raster']
 action('pair');assert t.locator(".sheetPaper img").count()==2
 action("verify");t.wait_for_selector(".compareForm")
 assert "已带入方案 B" in t.inner_text(".compareForm")
 assert t.locator("#dropLabel img").get_attribute("src")==saved["sheets"]["b"]["raster"]
 assert len(calls)==4
 t.keyboard.press("Escape");click("new");t.wait_for_selector("#image")
 t.locator("#image").set_input_files(dict(name="another.png",mimeType="image/png",buffer=base64.b64decode(src.split(",")[1])))
 t.wait_for_selector("#dropLabel img");shot("direct")
 click("redraw")
 assert len(calls)==4 and not t.locator(".sheetChecks").is_visible()
 action("both");t.wait_for_selector(".directions button:nth-child(2) img")
 assert len(calls)==6 and not calls[4]["design"] and calls[5]["image"]==src
 assert not t.locator("[data-sheet=verify]").count()
 t.keyboard.press("Escape");click("design");assert t.locator(".directions img").count()==2
 print("Hero, 3 examples, 6 exports, upload, A + failed B, retry, comparison, restore, issues",issues,"external requests",hidden)
 assert not issues and not hidden
 b.close()
