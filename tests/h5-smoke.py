"""uni-app H5 构建冒烟测试。

先构建：
    npm run build:h5
再运行：
    python tests/h5-smoke.py

默认使用 Playwright Chromium/Chrome；可选 UI_BROWSER=firefox 或 UI_BROWSER=webkit。
"""

from __future__ import annotations

import functools
import http.server
import os
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist" / "build" / "h5"
GAME_KEY = "sudoku-uniapp:game:v1"
PREFS_KEY = "sudoku-uniapp:prefs:v1"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(DIST))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def launch_browser(playwright):
    requested = os.environ.get("UI_BROWSER", "chrome").strip().lower()
    if requested in ("firefox", "webkit"):
        return getattr(playwright, requested).launch(headless=True)
    if requested == "chromium":
        return playwright.chromium.launch(headless=True)
    try:
        return playwright.chromium.launch(channel="chrome", headless=True)
    except Exception:
        return playwright.chromium.launch(headless=True)


def make_page(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    return context, page, errors


def load(page, url):
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".cell", timeout=60000)
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(200)


def read_game(page):
    return page.evaluate(
        f"(() => {{ const raw = JSON.parse(localStorage.getItem('{GAME_KEY}'));"
        " return raw && raw.data; })()"
    )


def read_prefs(page):
    return page.evaluate(
        f"(() => {{ const raw = JSON.parse(localStorage.getItem('{PREFS_KEY}'));"
        " return raw && raw.data; })()"
    )


def wait_game(page, predicate="true"):
    page.wait_for_function(
        f"(() => {{ const raw = JSON.parse(localStorage.getItem('{GAME_KEY}'));"
        f" if (!raw || !raw.data) return false; const g = raw.data; return ({predicate}); }})()",
        timeout=60000,
    )
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(120)


def open_generator(page):
    page.locator(".hero-actions .small-action").filter(has_text="新题").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.wait_for_timeout(150)


def choose_rule(page, label):
    page.locator(".sheet-root .rule-tile").filter(has_text=label).first.click()


def choose_chip(page, label):
    page.locator(".sheet-root .chip").filter(has_text=label).first.click()


def submit_generator(page):
    page.locator(".sheet-root .primary-button").filter(has_text="生成新题").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=10000)


def click_number(page, digit):
    page.locator(".number-button").nth(digit - 1).click()


def fill_cell(page, index, digit):
    page.locator(".cell").nth(index).click()
    click_number(page, digit)


def test_h5(browser, url):
    context, page, errors = make_page(browser, url)
    load(page, url)

    # 初始题目与基础填写。
    assert page.locator(".cell").count() == 81
    assert page.locator(".cell.is-given").count() == 30
    assert page.locator(".mode-title").inner_text() == "标准数独"
    game = read_game(page)
    assert game["difficulty"] == "medium" and game["clues"] == 30
    blank = next(index for index, value in enumerate(game["puzzle"]) if value == 0)
    digit = game["solution"][blank]
    fill_cell(page, blank, digit)
    wait_game(page, f"g.values[{blank}] === {digit}")
    assert page.locator(".cell.is-user").count() == 1

    # 撤销 / 重做。
    page.locator(".tool-button").filter(has_text="撤销").click()
    wait_game(page, f"g.values[{blank}] === 0")
    page.locator(".tool-button").filter(has_text="重做").click()
    wait_game(page, f"g.values[{blank}] === {digit}")

    # 笔记模式与擦除。
    blank2 = next(index for index, value in enumerate(game["puzzle"]) if value == 0 and index != blank)
    page.locator(".cell").nth(blank2).click()
    page.locator(".tool-button").filter(has_text="笔记").click()
    click_number(page, 4)
    wait_game(page, f"g.notes[{blank2}] === 8")
    page.locator(".tool-button").filter(has_text="笔记").click()
    page.locator(".tool-button").filter(has_text="擦除").click()
    wait_game(page, f"g.notes[{blank2}] === 0 && g.values[{blank2}] === 0")

    # 提示：读取下一步并应用。
    page.locator(".action-button").filter(has_text="提示").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    assert "NEXT MOVE" in page.locator(".sheet-root").inner_text()
    page.locator(".sheet-root .sheet-footer .primary-button").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=10000)
    wait_game(page, "g.hints >= 1")

    # 生成规则题，验证规则范围和规则按钮。
    open_generator(page)
    choose_rule(page, "马步")
    choose_chip(page, "困难")
    submit_generator(page)
    wait_game(page, "g.rules.antiKnight === true")
    assert page.locator(".mode-title").inner_text() == "马步数独"
    assert page.locator(".cell.is-given").count() == 24
    game = read_game(page)
    blank3 = next(index for index, value in enumerate(game["puzzle"]) if value == 0)
    page.locator(".cell").nth(blank3).click()
    page.locator(".mini-action").filter(has_text="规则范围").click()
    page.wait_for_timeout(200)
    assert page.locator(".cell.is-rule-peer").count() > 0
    fill_cell(page, blank3, game["solution"][blank3])
    wait_game(page, f"g.values[{blank3}] === {game['solution'][blank3]}")

    # 深色主题。
    page.locator(".hero-actions .small-action").filter(has_text="设置").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.locator(".setting-row").filter(has_text="深色主题").locator("uni-switch").click()
    page.wait_for_timeout(200)
    assert "theme-dark" in page.locator(".page").get_attribute("class")
    page.locator(".sheet-root .sheet-close").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=5000)

    # 逐步推理默认使用当前确认盘面，并可切回系统标准解法。
    page.locator(".action-button").filter(has_text="推理").click()
    page.wait_for_selector(".wt-root", timeout=10000)
    assert page.locator(".wt-title").is_visible()
    assert "当前确认盘面" in page.locator(".wt-source.is-active").inner_text()
    assert "已填 1 格" in page.locator(".wt-context").inner_text()
    assert "手动填写" in page.locator(".wt-manual-note").inner_text()
    assert page.locator(".wt-board .cell.is-manual").count() == 1
    page.locator(".wt-source").filter(has_text="系统标准解法").click()
    page.wait_for_function(
        "document.querySelector('.wt-context').textContent.includes('系统标准解法（原始题面）开始')"
    )
    page.locator(".wt-close").click()
    page.wait_for_selector(".wt-root", state="detached", timeout=5000)

    # 标准极限题：验证反证试探与分支验证。
    open_generator(page)
    choose_rule(page, "标准")
    choose_chip(page, "极限")
    submit_generator(page)
    wait_game(page, "g.difficulty === 'extreme' && g.clues === 18 && !g.rules.antiKnight")
    page.locator(".action-button").filter(has_text="推理").click()
    page.wait_for_selector(".wt-root", timeout=10000)
    found_trial = False
    for _ in range(80):
        if page.locator(".wt-technique").inner_text() == "反证试探":
            found_trial = True
            break
        footer = page.locator(".wt-footer")
        next_key = footer.locator(".wt-control").filter(has_text="下一关键步")
        classes = next_key.get_attribute("class") or ""
        if "is-disabled" not in classes:
            next_key.click()
        else:
            footer.locator(".wt-control").filter(has_text="下一步").click()
        page.wait_for_timeout(80)
    assert found_trial
    assert page.locator(".wt-branch").count() > 0
    page.locator(".wt-branch-head").first.click()
    page.wait_for_timeout(150)
    assert page.locator(".wt-branch-step").count() > 0
    page.locator(".wt-directory-head").click()
    page.wait_for_timeout(150)
    assert page.locator(".wt-step-item").count() > 0
    page.locator(".wt-close").click()
    page.wait_for_selector(".wt-root", state="detached", timeout=5000)

    # 刷新后继续当前题目，并保留深色偏好。
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector(".cell", timeout=60000)
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(200)
    assert "theme-dark" in page.locator(".page").get_attribute("class")
    assert page.locator(".mode-title").inner_text() == "标准数独"
    assert page.locator(".cell.is-given").count() == 18
    assert read_prefs(page)["darkMode"] is True

    assert not errors, errors
    context.close()


def main():
    if not DIST.exists():
        raise SystemExit("dist/build/h5 不存在，请先运行 npm run build:h5")
    server, url = start_server()
    try:
        with sync_playwright() as playwright:
            browser = launch_browser(playwright)
            try:
                test_h5(browser, url)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("uni-app H5 smoke checks passed.")


if __name__ == "__main__":
    main()
