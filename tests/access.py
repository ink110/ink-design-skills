import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.getenv("INK_URL",Path('Ink Design Skills.html').resolve().as_uri())
violations=[]
def check(t,name):
 if os.getenv('AXE_PATH'):
  t.add_script_tag(content=Path(os.environ['AXE_PATH']).read_text()) if not t.evaluate("!!window.axe") else None
  v=t.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(r=>[r.id,r.nodes.slice(0,3).map(n=>n.target),r.nodes[0].failureSummary])""")
  if v:violations.append((name,v))
 print(name,'done')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
 ctx=b.new_context(bypass_csp=bool(os.getenv('AXE_PATH')),offline=True)
 t=ctx.new_page();t.set_default_timeout(3000)
 t.on('pageerror',lambda e:violations.append(str(e)))
 t.goto(url+"#desk");t.wait_for_selector('.desk')
 def click(name):t.locator(f'[data-op="{name}"]').first.click()
 for name in ['home','help','install','trials','intent','new','rules','trial0','trial1']:
  if name=='rules':
   t.locator('nav a[href="#rules"]').click();t.wait_for_selector('#cards')
  elif name.startswith('trial') and name!='trials':
   click('trials');click('trial-'+name[-1]);t.wait_for_selector('.desk');t.wait_for_timeout(120)
  elif name!='home':click('prompt' if name=='intent' else name)
  for w in [320,360,375,390,412,600,768,899,900,1024,1280,1440,1600]:
   t.set_viewport_size(dict(width=w,height=820));t.wait_for_timeout(26)
   over=t.evaluate('''()=>[...document.querySelectorAll("html,body,header,nav,.nav,dialog[open],.modalBody,.tools,.intro,.reportHead,.reportFoot,.foot,.toggle,.details,.handle,.line,.rowMeta,.actions,.viewer,.checks,.report,.desk,.choices,.library")].filter(e=>e.scrollWidth>e.clientWidth+1 && e.clientWidth>0).map(e=>[e.className||e.tagName,e.scrollWidth,e.clientWidth])''')
   if over:violations.append((name,w,over))
  check(t,name)
  if t.locator('dialog[open]').count():t.keyboard.press('Escape')
 t.set_viewport_size(dict(width=390,height=844));check(t,'narrow')
 b.close()
print('issues',len(violations))
for v in violations[:25]:print(v)
assert not violations
