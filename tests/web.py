"""Static Pages flow. Model traffic is always intercepted, even in SITE_URL mode."""
import base64
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

url = os.environ.get("SITE_URL", "https://ink110.github.io/ink-design-skills/").rstrip("/") + "/"
hosts = {"dashscope.aliyuncs.com", "api.deepseek.com", "vision.example"}
calls, errors = [], []
qkey, dkey, ckey = "mock-qwen-only", "mock-deepseek-only", "mock-custom-only"
replay = os.getenv("REPLAY")
responses = []
objects = {}
downloads = []
root = Path(__file__).resolve().parents[1]
static = {"index.html", "style.css"} | {f.name for f in root.glob("*.js")}
static |= {"assets/" + f.name for f in (root / "assets").iterdir() if f.suffix in (".svg", ".webp")}


def intercept(route):
    req = route.request
    host = urlsplit(req.url).hostname
    if req.url.startswith(url) and req.method == "GET":
        name = req.url[len(url):].split("?")[0] or "index.html"
        if name in static and not req.headers.get("authorization"):
            if os.environ.get("SITE_URL"):
                return route.continue_()
            return route.fulfill(path=root / name)
    if req.url in objects and req.method == "GET":
        downloads.append(req.headers)
        if not objects[req.url]:
            return route.abort()
        return route.fulfill(headers={"Access-Control-Allow-Origin": "*"},
                             content_type="image/png", body=objects[req.url])
    if host not in hosts or req.method != "POST" or not responses:
        errors.append(("unexpected request", host, req.method))
        return route.abort()
    calls.append((req.url, req.headers, req.post_data_json))
    reply = responses.pop(0)
    headers = {"Access-Control-Allow-Origin": "*"}
    if reply == "cors":
        return route.abort()
    if isinstance(reply, int):
        return route.fulfill(status=reply, json={"error": {"message": qkey}}, headers=headers)
    text = json.dumps(reply, ensure_ascii=False)
    if "output" in reply:
        body = reply
    elif req.url.endswith("/messages"):
        body = {"content": [{"type": "text", "text": text}]}
    else:
        body = {"choices": [{"message": {"content": text}}]}
    route.fulfill(headers=headers, json=body)


def click(op):
    t.locator(f'[data-op="{op}"]:visible').first.click()


def sheet(op):
    t.locator(f'[data-sheet="{op}"]:visible').first.click()


def upload():
    t.locator("#image").set_input_files(dict(
        name="会员设计稿.png", mimeType="image/png", buffer=base64.b64decode(src.split(",")[1])
    ))
    t.wait_for_selector("#dropLabel img")


def start():
    t.locator("#brief [value=review]").click()


def check(n, host, key, model):
    address, headers, body = calls[n]
    assert urlsplit(address).hostname == host and not urlsplit(address).query
    assert not ({"x-ink-session", "cookie", "referer"} & headers.keys())
    assert key not in address + json.dumps(body)
    if address.endswith("/messages"):
        assert headers["x-api-key"] == key and "authorization" not in headers
    else:
        assert headers["authorization"] == "Bearer " + key and "x-api-key" not in headers
    assert body["model"] == model
    return body["messages"][0]["content"]


flags = ["--use-mock-keychain", "--password-store=basic"]
assert "--use-mock-keychain" in flags
with tempfile.TemporaryDirectory() as profile, sync_playwright() as pw:
    context = pw.chromium.launch_persistent_context(
        user_data_dir=profile, args=flags, executable_path=os.getenv("BROWSER_PATH") or None,
        service_workers="block", accept_downloads=True, viewport=dict(width=1440, height=900)
    )
    context.route("**/*", intercept)
    t = context.pages[0]
    t.set_default_timeout(7000)
    t.on("pageerror", lambda exc: errors.append(str(exc)))
    t.goto(url + "?v=24")
    assert t.evaluate("webEdition && live && !desktopSession")
    assert "评我的设计稿" in t.inner_text(".heroActions")
    assert "可能计费" in t.inner_text(".coverTerms")
    t.locator(".studyAction").click()
    assert "28 元" in t.inner_text(".membershipGuide")
    assert t.locator(".sheetTools [data-sheet=pair]").get_attribute("aria-pressed") == "true"
    assert t.locator(".sheetPaper img").count() == 2
    sheet("origin")
    assert t.locator(".sheetPaper img").count() == 1
    sheet("pair")
    sheet("annotations")
    t.wait_for_selector(".report .finding.active")
    assert t.locator(".pin").count() == 3
    assert not calls and not errors, errors
    t.locator(".brand").click()
    t.locator(".goReview").first.click()
    assert not t.evaluate("configured().some(c=>['ollama','codex'].includes(c.kind))")
    for w, h in [(320, 720), (390, 844), (1024, 680), (1366, 768), (1280, 800), (1440, 900), (1440, 921), (1440, 960), (1440, 992), (1440, 1080)]:
        t.set_viewport_size(dict(width=w, height=h))
        assert t.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth &&
            document.querySelector('#modelSecret').getBoundingClientRect().bottom <=
            document.querySelector('.formBottom').getBoundingClientRect().top"""), (w,h)
    report = t.evaluate("scenarios[2].report")
    report.update(imageStatus="seen", layout=dict(regions="主内容", choices="权益", links="开通入口"))
    src = t.evaluate("imageBlob('case2').then(dataUrl)")
    artwork = []
    for v, color in [("a", "#edd435"), ("b", "#3231dd")]:
        svg = f'''<svg viewBox="0 0 412 812"><image href="source" width="412" height="812"/>
        <rect width="412" height="42" fill="{color}"/><text x="25" y="31">Test {v}</text>
        {'<circle cx="110" cy="22" r="8"/> '*6}</svg>'''
        data = dict(title="模拟稿" + v, rationale="检查请求和展示", svg=svg)
        if replay:
            data = json.loads((Path(replay) / ("2" + v + "v.json")).read_text())
        artwork.append(dict(data, imageStatus="seen"))
    a, b = artwork
    upload()
    t.fill("[name=task]", "检查首扣与续费条件")
    t.fill("#modelSecret", qkey)
    assert not calls and not errors, errors
    responses.extend([report, a, 429, b])
    start()
    t.wait_for_selector(".reportHead")
    assert t.evaluate("p.aiDone && p.report.findings.length>0")
    click("design")
    t.fill("#sheetNote", "沿用品牌蓝")
    sheet("both")
    t.wait_for_selector(".sheetNotice.warning")
    assert "429" in t.inner_text(".sheetNotice"), t.inner_text(".sheetNotice")
    assert t.evaluate("!!p.sheets.a && !p.sheets.b") and len(calls) == 3
    sheet("one")
    t.wait_for_selector(".directions button:nth-child(2) img")
    assert t.evaluate("p.sheets.a.raster !== p.sheets.b.raster")
    for i, expected in enumerate(["首扣与续费", "方案 A", "方案 B", "方案 B"]):
        payload = check(i, "dashscope.aliyuncs.com", qkey, "qwen3-vl-plus")
        assert payload[1]["image_url"]["url"] == src and expected in payload[0]["text"]
        if i:
            assert "沿用品牌蓝" in payload[0]["text"]
            assert report["findings"][0]["fix"][:50] in payload[0]["text"]
    sheet("pair")
    for choice in ("a", "b"):
        sheet(choice)
        with t.expect_download() as dl:
            sheet("save")
        assert dl.value.path().read_bytes().startswith(b"\x89PNG\r\n\x1a\n")
    sheet("verify")
    t.check("#dual")
    responses.append(dict(imageStatus="seen", inventory="选择方案与续费方式", summary="尚需核实",
                          verify="完成率与误操作率", checks=[
                              dict(id=str(i+1), evidence="证据不足", verdict="无法判断", next="验证流程")
                              for i in range(len(report["findings"]))]))
    start()
    t.wait_for_selector("dialog[open] .reviewPair")
    payload = check(4, "dashscope.aliyuncs.com", qkey, "qwen3-vl-plus")
    assert len(payload) == 3 and payload[1]["image_url"]["url"] == src
    assert payload[2]["image_url"]["url"] == t.evaluate("p.sheets.b.raster")
    t.keyboard.press("Escape")
    click("export")
    with t.expect_download() as dl:
        click("save")
    exported = dl.value.path().read_text()
    assert qkey not in exported and "dashscope.aliyuncs.com" not in exported
    t.reload()
    click("new")
    assert t.input_value("#modelSecret") == "" and t.evaluate("!tokens.size")
    upload()
    click("quick-1")
    t.fill("#modelSecret", dkey)
    click("redraw")
    assert len(calls) == 5
    responses.extend([a, b])
    sheet("both")
    t.wait_for_selector(".directions button:nth-child(2) img")
    for i in (5, 6):
        data = check(i, "api.deepseek.com", dkey, "deepseek-flash")
        assert "本次直接从原稿改图" in data[0]["text"] and data[1]["image_url"]["url"] == src
    t.keyboard.press("Escape")
    responses.extend([401, "cors", report])
    click("review")
    t.wait_for_selector(".reviewState[role=alert]")
    assert "401" in t.inner_text(".reviewState") and qkey not in t.inner_text("body")
    click("review")
    t.locator(".reviewState").filter(has_text="CORS").first.wait_for()
    click("review")
    t.wait_for_selector(".reportHead")
    check(9, "api.deepseek.com", dkey, "deepseek-flash")
    for protocol in ("compatible", "anthropic"):
        click("new")
        upload()
        click("addModel")
        t.select_option("#protocol", protocol)
        t.fill("#modelId", "test-vl")
        t.fill("#modelBase", "http://127.0.0.1:9999/v1")
        t.fill("#modelSecret", ckey)
        click("persistModel")
        assert "HTTPS" in t.inner_text("#brief .error")
        t.fill("#modelBase", "https://vision.example/v1")
        assert not t.input_value("#modelSecret")
        t.fill("#modelSecret", ckey)
        click("persistModel")
        responses.append(report)
        start()
        t.wait_for_selector(".reportHead")
        data = check(-1, "vision.example", ckey, "test-vl")
        if protocol == "anthropic":
            assert data[1]["source"]["data"] == src.split(",")[1]
        else:
            assert data[1]["image_url"]["url"] == src
    stored = t.evaluate("JSON.stringify(localStorage)+JSON.stringify(sessionStorage)+JSON.stringify(projects)")
    assert all(value not in stored for value in [qkey, dkey, ckey, "vision.example"])
    assert not errors and len(calls) == 12 and not responses, (errors, len(calls))
    click("new")
    upload()
    click("quick-0")
    t.fill("#modelSecret", qkey)
    click("redraw")
    t.select_option("#renderMethod", "qwen-image-2.0")
    sheet("key")
    t.fill(".sheetKey input", "mock-second-qwen")
    for key in ("a", "b"):
        link = "https://output.oss-cn-beijing.aliyuncs.com/" + key + ".png?signature=mock"
        objects[link] = base64.b64decode(json.loads(exported)["sheets"][key]["raster"].split(",")[1]) if key == "a" else None
        responses.append({"output": {"choices": [{"message": {"content": [{"image": link}]}}]}})
    sheet("both")
    t.wait_for_selector(".sheetNotice.warning a")
    assert t.locator(".sheetNotice a").get_attribute("href") == link
    assert len(downloads) == 2 and len(calls) == 14 and not errors and not responses
    for address, headers, data in calls[-2:]:
        assert address == "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation"
        assert headers["authorization"] == "Bearer mock-second-qwen"
        assert data["input"]["messages"][0]["content"][0]["image"] == src and data["model"] == "qwen-image-2.0"
    assert all(not ({"authorization", "x-api-key", "referer", "cookie"} & data.keys()) for data in downloads)
    assert t.evaluate("!!p.sheets.a && !p.sheets.b && tokens.get('qwen')") == qkey
    assert "signature=mock" not in t.evaluate("JSON.stringify(p)")
    t.keyboard.press("Escape")
    context.close()
    print("PASS: upload, review, A/B, B retry, PNG, dual verification, export, direct redraw, errors, custom APIs, image editing, CORS recovery")
