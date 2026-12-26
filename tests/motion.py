"""Exercise the real brand interaction and hero with no model or account."""
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
site = "https://ink110.github.io/ink-design-skills/"
flags = ["--use-mock-keychain", "--password-store=basic"]
assert "--use-mock-keychain" in flags
errors = []


def static(route):
    url = route.request.url
    if url.startswith(site) and route.request.method == "GET":
        if os.getenv("LIVE"):
            return route.continue_()
        path = (root / urlsplit(url[len(site):]).path).resolve()
        if path.is_relative_to(root):
            return route.fulfill(path=path / "index.html" if path.is_dir() else path)
    errors.append(url[:100])
    route.abort()


def position(selector):
    return page.locator(selector).first.evaluate(
        "el => {const m=el.transform.baseVal.getItem(0).matrix;return [m.e,m.f]}"
    )


def look(x, y):
    page.mouse.move(x, y)
    page.wait_for_timeout(350)
    return position(".inkPupils")


def check_header():
    page.set_viewport_size({"width": 1440, "height": 900})
    page.wait_for_selector(".inkMark")
    assert page.locator(".inkMark").count() == 1
    assert page.locator(".inkBody path").first.get_attribute("d") in (
        root / "assets/mark.svg"
    ).read_text()
    assert look(2, 20)[0] < -2
    assert look(1260, 44)[0] > 4
    assert look(36, 800)[1] > 6
    for width in (320, 375, 390, 768, 1024, 1280, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        assert page.evaluate("""() => {
          const logo = document.querySelector('.brand').getBoundingClientRect();
          const mark = document.querySelector('.inkMark').getBoundingClientRect();
          const others = [...document.querySelectorAll('header a:not(.brand),header button')]
            .map(e=>e.getBoundingClientRect()).filter(r=>r.width && r.top<logo.bottom && r.bottom>logo.top);
          return mark.width >= 28 && Math.abs(mark.width-mark.height)<1 &&
            logo.right <= innerWidth && others.every(r=>r.left >= logo.right);
        }"""), width


with tempfile.TemporaryDirectory() as profile, sync_playwright() as pw:
    browser = pw.chromium.launch_persistent_context(
        user_data_dir=profile, executable_path=os.getenv("BROWSER_PATH"),
        args=flags, service_workers="block", viewport={"width": 1440, "height": 900},
        reduced_motion="no-preference", has_touch=True,
    )
    browser.route("**/*", static)
    page = browser.pages[0]
    page.set_default_timeout(40000 if os.getenv("LIVE") else 5000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(site + "?v=26#home")
    check_header()
    look(1400, 320)
    right = position(".inkLens")
    look(5, 320)
    left = position(".inkLens")
    assert right[0] - left[0] > 75
    assert page.locator(".heroEyes").get_attribute("opacity") == "1"
    page.locator(".inspectHero").press("Enter")
    page.wait_for_selector(".heroTip")
    page.locator(".inspectHero").press("Escape")
    assert not page.locator(".heroTip").is_visible()
    # The header is replaced during navigation. The artwork must survive.
    page.locator(".goReview").click()
    page.wait_for_selector("#brief")
    check_header()
    page.locator(".brand").click()
    page.mouse.move(1380, 40)
    page.wait_for_selector(".inkSmile")
    assert not page.locator(".inkEyes").is_visible()
    page.wait_for_selector(".atCover .inkEyes")
    assert position(".inkPupils")[0] > 4
    page.wait_for_timeout(390)
    assert abs(position(".inkBody")[1] - 60) < .01
    page.locator(".inkMark").evaluate("e=>e.closest('a').focus()")
    page.keyboard.press("Enter")
    page.wait_for_selector(".inkSmile")
    page.wait_for_selector(".inkEyes")
    page.set_viewport_size({"width": 390, "height": 844})
    page.touchscreen.tap(32, 30)
    page.wait_for_selector(".inkSmile")
    page.wait_for_selector(".inkEyes")
    page.wait_for_function("() => document.querySelector('.heroEyes').getAttribute('opacity')==='0'")
    page.emulate_media(reduced_motion="reduce")
    assert look(3, 4) == look(380, 710)
    assert page.locator(".heroEyes").get_attribute("opacity") == "0"
    page.emulate_media(reduced_motion="no-preference")
    page.goto(site + "demo/")
    check_header()
    page.locator(".brand").click()
    page.wait_for_selector(".coverHero")
    assert not errors, errors
    browser.close()
print("PASS: gaze, lens, smile, landing, keyboard, tap, reduced motion, navigation, responsive headers")
