"""uni-app H5 功能扩展冒烟测试。

先构建：
    npm run build:h5
再运行：
    python tests/h5-features.py

覆盖手机首屏布局、H5 宽屏弹窗与推理弹窗、计时与暂停、多选批量、色弱主题、自定义已知数、题库、每日一题、
导入、导出/分享链接、打印、战绩记录。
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
STATS_KEY = "sudoku-uniapp:stats:v1"
LIBRARY_KEY = "sudoku-uniapp:library:v1"
SHARE_BASE = "https://fiafeng.github.io/sudoku-atelier/"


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


def make_page(browser, width=390, height=844):
    options = {
        "viewport": {"width": width, "height": height},
        "locale": "zh-CN",
    }
    if browser.browser_type.name == "chromium":
        options["permissions"] = ["clipboard-read", "clipboard-write"]
    context = browser.new_context(**options)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    return context, page, errors


def load(page, url):
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".cell", timeout=60000)
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(200)


def wait_game(page, predicate="true"):
    page.wait_for_function(
        f"(() => {{ const raw = JSON.parse(localStorage.getItem('{GAME_KEY}'));"
        f" if (!raw || !raw.data) return false; const g = raw.data; return ({predicate}); }})()",
        timeout=60000,
    )
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(150)


def read_storage(page, key):
    return page.evaluate(
        f"(() => {{ const raw = JSON.parse(localStorage.getItem('{key}'));"
        " return raw && raw.data; })()"
    )


def read_game(page):
    return read_storage(page, GAME_KEY)


def open_sheet_from_feature(page, label):
    page.locator(".feature-nav .feature-button").filter(has_text=label).click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.wait_for_timeout(150)


def close_sheet(page):
    page.locator(".sheet-root .sheet-close").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=5000)


def fill_correct_cell(page, index, digit):
    page.locator(".cell").nth(index).click()
    page.locator(".number-button").nth(digit - 1).click()


def test_h5_features(browser, url):
    context, page, errors = make_page(browser)
    load(page, url)

    # 手机尺寸下，主要操作区应完整位于首屏内。
    layout = page.evaluate(
        """() => {
          const box = (selector) => {
            const node = document.querySelector(selector);
            return node ? node.getBoundingClientRect().bottom : 0;
          };
          return {
            actionBottom: box('.action-row'),
            tipBottom: box('.play-tip'),
            height: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
            width: window.innerWidth,
          };
        }"""
    )
    assert layout["actionBottom"] <= layout["height"], layout
    assert layout["tipBottom"] <= layout["height"], layout
    assert layout["scrollWidth"] <= layout["width"] + 1, layout

    # 计时与暂停。
    page.wait_for_timeout(1300)
    before_pause = page.locator(".timer-value").inner_text()
    page.locator(".timer-pause").click()
    page.wait_for_timeout(200)
    assert page.locator(".pause-overlay").count() == 1
    paused = page.locator(".timer-value").inner_text()
    page.wait_for_timeout(1200)
    assert page.locator(".timer-value").inner_text() == paused
    page.locator(".pause-resume").click()
    page.wait_for_timeout(1300)
    after_resume = page.locator(".timer-value").inner_text()
    assert after_resume != paused

    # 多选批量写入。
    game = read_game(page)
    blanks = [index for index, value in enumerate(game["puzzle"]) if value == 0][:2]
    page.locator(".tool-button").filter(has_text="多选").click()
    page.wait_for_timeout(100)
    for index in blanks:
        page.locator(".cell").nth(index).click()
    page.wait_for_timeout(150)
    assert page.locator(".cell.is-multi").count() == 2
    assert "已选 2 格" in page.locator(".selection-count").inner_text()
    page.locator(".number-button").nth(0).click()
    wait_game(page, f"g.values[{blanks[0]}] === 1 && g.values[{blanks[1]}] === 1")
    page.locator(".tool-button").filter(has_text="多选").click()

    # 色弱主题。
    page.locator(".hero-actions .small-action").filter(has_text="设置").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.locator(".setting-row").filter(has_text="色弱友好配色").locator("uni-switch").click()
    page.wait_for_timeout(200)
    assert "theme-colorblind" in page.locator(".page").get_attribute("class")
    assert read_storage(page, PREFS_KEY)["colorBlind"] is True
    close_sheet(page)

    # 自定义已知数数量。
    page.locator(".hero-actions .small-action").filter(has_text="新题").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.wait_for_timeout(150)
    page.locator(".custom-clue-row uni-switch").click()
    page.wait_for_timeout(150)
    page.locator(".clue-step-button").first.click()
    page.wait_for_timeout(150)
    assert "自定义 29 个已知数" in page.locator(".target-copy").inner_text()
    page.locator(".sheet-root .primary-button").filter(has_text="生成新题").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=10000)
    wait_game(page, "g.customClues === true && g.targetClues === 29")
    custom_game = read_game(page)

    # 题库：自动保存旧题，保存当前无进度题目，收藏与重命名。
    open_sheet_from_feature(page, "题库")
    assert page.locator(".library-item").count() >= 1
    before = page.locator(".library-item").count()
    page.locator(".library-toolbar-button").first.click()
    page.wait_for_timeout(350)
    assert page.locator(".library-item").count() == before + 1
    first = page.locator(".library-item").first
    first.locator(".item-action").filter(has_text="收藏").click()
    page.wait_for_timeout(200)
    first = page.locator(".library-item").first
    first.locator(".item-action").filter(has_text="重命名").click()
    page.wait_for_timeout(150)
    first.locator(".rename-input input").fill("自动测试题")
    first.locator(".rename-button").filter(has_text="保存").click()
    page.wait_for_timeout(200)
    assert read_storage(page, LIBRARY_KEY)["entries"][0]["name"] == "自动测试题"
    close_sheet(page)

    # 导出：复制分享链接、打印当前题目，并在新页面打开分享链接。
    can_read_clipboard = browser.browser_type.name == "chromium"
    open_sheet_from_feature(page, "导出")
    page.get_by_text("复制分享链接", exact=True).click()
    page.wait_for_timeout(300)
    if can_read_clipboard:
        share_url = page.evaluate("navigator.clipboard.readText()")
        assert share_url.startswith(SHARE_BASE), share_url
        assert "?v=1&p=" in share_url
    if browser.browser_type.name != "firefox":
        page.get_by_text("打印题目", exact=True).click()
        page.wait_for_timeout(400)
        assert page.locator("iframe#sudoku-print-frame").count() == 1
        print_frame = page.frame_locator("iframe#sudoku-print-frame")
        assert "数独工坊" in print_frame.locator("body").inner_text()
        assert print_frame.locator(".print-cell").count() == 81
    close_sheet(page)

    shared_errors = []
    if can_read_clipboard:
        shared_context, shared_page, shared_errors = make_page(browser)
        query = share_url.split("?", 1)[1]
        shared_page.goto(f"{url}/?{query}", wait_until="domcontentloaded")
        shared_page.wait_for_selector(".cell", timeout=60000)
        shared_page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
        shared_page.wait_for_timeout(400)
        assert read_game(shared_page)["puzzle"] == custom_game["puzzle"]
        shared_context.close()

    # 每日一题。
    page.locator(".feature-nav .feature-button").filter(has_text="每日一题").click()
    wait_game(page, "Boolean(g.dailyDate)")
    page.wait_for_timeout(200)
    assert page.locator(".meta-daily").count() == 1
    page.locator(".feature-nav .feature-button").filter(has_text="战绩").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.wait_for_timeout(150)
    assert "继续今日一题" in page.locator(".stats-section-head .mini-button").first.inner_text()
    close_sheet(page)

    # 导入近完成题面，完成后记录战绩和题库。
    daily = read_game(page)
    blank = next(index for index, value in enumerate(daily["puzzle"]) if value == 0)
    puzzle = daily["solution"].copy()
    puzzle[blank] = 0
    puzzle_string = "".join(str(value) for value in puzzle)
    open_sheet_from_feature(page, "导入")
    page.locator(".import-textarea textarea").fill(puzzle_string)
    page.locator(".import-input input").fill("端到端测试")
    page.locator(".sheet-root .primary-button").filter(has_text="校验并导入").click()
    page.wait_for_selector(".sheet-root", state="detached", timeout=15000)
    wait_game(page, "g.difficulty === 'custom' && g.clues === 80")
    imported = read_game(page)
    fill_correct_cell(page, blank, daily["solution"][blank])
    wait_game(page, "g.solved === true")
    stats = read_storage(page, STATS_KEY)
    assert stats["totalSolved"] >= 1
    assert read_storage(page, LIBRARY_KEY)["entries"][0]["name"] == "端到端测试"
    assert imported["libraryId"] == read_game(page)["libraryId"]
    page.wait_for_selector("uni-modal", timeout=3000)
    page.locator("uni-modal").get_by_text("留在此题", exact=True).last.click()
    page.wait_for_selector("uni-modal", state="hidden", timeout=3000)

    page.locator(".feature-nav .feature-button").filter(has_text="战绩").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.wait_for_timeout(150)
    assert "完成局数" in page.locator(".sheet-root").inner_text()
    close_sheet(page)

    assert not errors, errors
    assert not shared_errors, shared_errors
    context.close()


def test_desktop_overlays(browser, url):
    context, page, errors = make_page(browser, 1440, 900)
    load(page, url)

    page.locator(".hero-actions .small-action").filter(has_text="设置").click()
    page.wait_for_selector(".sheet-panel", timeout=5000)
    sheet = page.evaluate(
        """() => {
          const node = document.querySelector('.sheet-panel');
          const rect = node.getBoundingClientRect();
          return {
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: innerHeight,
          };
        }"""
    )
    assert sheet["bottom"] < sheet["height"] - 40, sheet
    assert abs((sheet["top"] + sheet["bottom"]) / 2 - sheet["height"] / 2) < 12, sheet
    assert sheet["width"] <= 560, sheet
    close_sheet(page)

    page.locator(".action-button").filter(has_text="推理").click()
    page.wait_for_selector(".wt-root", timeout=10000)
    page.wait_for_selector(".wt-panel", timeout=5000)
    overlay = page.evaluate(
        """() => {
          const panel = document.querySelector('.wt-panel').getBoundingClientRect();
          const board = document.querySelector('.wt-board').getBoundingClientRect();
          return {
            panelTop: panel.top,
            panelBottom: panel.bottom,
            panelWidth: panel.width,
            panelHeight: panel.height,
            boardWidth: board.width,
            viewportWidth: innerWidth,
            viewportHeight: innerHeight,
          };
        }"""
    )
    assert overlay["panelWidth"] <= 760, overlay
    assert overlay["panelHeight"] <= overlay["viewportHeight"] - 40, overlay
    assert overlay["boardWidth"] <= 500, overlay
    assert overlay["boardWidth"] < overlay["viewportWidth"] * 0.5, overlay
    page.locator(".wt-close").click()
    page.wait_for_selector(".wt-root", state="detached", timeout=5000)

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
                test_h5_features(browser, url)
                test_desktop_overlays(browser, url)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("uni-app H5 feature checks passed.")


if __name__ == "__main__":
    main()
