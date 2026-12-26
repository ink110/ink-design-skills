import os
from pathlib import Path
from playwright.sync_api import sync_playwright
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH'))
 t=b.new_page(offline=True)
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.set_default_timeout(2500)
 t.goto(os.getenv('INK_URL',Path('Ink Design Skills.html').resolve().as_uri())+'#desk')
 def test(name,ok):
  print('OK' if ok else 'FAIL',name)
  if not ok:errors.append(name)
 def focus(op):t.locator(f'[data-op="{op}"]').first.focus()
 def focused():return t.evaluate('document.activeElement.dataset.op')
 def key(k):t.keyboard.press(k)
 focus('after');key('Enter');test('switched with keyboard and focus retained',focused()=='after' and not t.locator('.pin').count())
 focus('before');key('Space');key('ArrowRight')
 test('right selects next issue',t.locator('.finding.active').get_attribute('data-id')=='1' and focused()=='issue-1')
 key('ArrowLeft');test('left selects previous issue',focused()=='issue-0')
 key('Tab');key('Enter');test('acceptance reachable',bool(t.locator('details[open]').count()))
 focus('done');key('Space');test('resolve with keyboard',focused()=='done' and t.locator('.resolved').count()==1)
 focus('plan');key('Enter');test('report dialog opens',t.locator('dialog').is_visible());key('Escape');test('returns to launcher',focused()=='plan')
 focus('big');key('Enter');key('Tab');test('focus stays in enlarged canvas',t.evaluate('!!document.activeElement.closest(".viewer")'))
 key('Escape');test('close enlargement with escape',focused()=='big' and not t.locator('body.big').count())
 focus('trials');key('Enter');focus('trial-0');key('Enter');t.wait_for_selector('.leader')
 focus('place');key('Enter');key('ArrowDown');key('ArrowLeft');key('Enter')
 test('keyboard pin placement',t.evaluate('p.report.findings[0].pin[0]===15.6 && p.report.findings[0].pin[1]===32.6'))
 b.close()
 assert not errors,errors
