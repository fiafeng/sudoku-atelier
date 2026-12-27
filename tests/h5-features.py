"""uni-app H5 功能扩展冒烟测试。

先构建：
    npm run build:h5
再运行：
    python tests/h5-features.py

覆盖手机首屏布局、H5 宽屏双栏与弹窗、键盘快捷键、规则解释、生成 Worker、计时与暂停、多选批量、
色弱主题、自定义已知数、题库、每日一题、导入、导出/分享链接、打印、战绩记录。
Chromium 额外覆盖备份下载/复制/恢复和 PWA 离线；其他浏览器跳过依赖浏览器安装/剪贴板的子项。
"""

from __future__ import annotations

import functools
import http.server
import json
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
    worker_requests = []
    page.on("request", lambda request: worker_requests.append(request.url) if "generate-worker" in request.url else None)
    load(page, url)
    assert any("generate-worker" in request for request in worker_requests), worker_requests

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

    # 规则与候选解释。
    game = read_game(page)
    explain_blank = next(index for index, value in enumerate(game["puzzle"]) if value == 0)
    page.locator(".cell").nth(explain_blank).click()
    open_sheet_from_feature(page, "规则")
    guide_text = page.locator(".sheet-root").inner_text()
    assert "规则与候选解释" in guide_text
    assert "基础规则" in guide_text
    assert "候选解释" in guide_text
    assert page.locator(".guide-rule").count() >= 1
    assert page.locator(".guide-section").count() >= 2
    close_sheet(page)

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
        assert share_url.startswith(url.rstrip("/") + "/"), share_url
        assert "?v=2&p=" in share_url
        assert "&s=" not in share_url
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

    layout = page.evaluate(
        """() => {
          const box = (selector) => {
            const rect = document.querySelector(selector).getBoundingClientRect();
            return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
          };
          return {
            inner: box('.page-inner'),
            board: box('.board-panel'),
            play: box('.play-panel'),
          };
        }"""
    )
    assert layout["inner"]["width"] >= 900, layout
    assert layout["play"]["x"] >= layout["board"]["x"] + layout["board"]["width"], layout
    assert abs(layout["play"]["y"] - layout["board"]["y"]) < 30, layout

    game = read_game(page)
    blank = next(index for index, value in enumerate(game["puzzle"]) if value == 0)
    digit = game["solution"][blank]
    page.locator(".cell").nth(blank).click()
    page.keyboard.press(str(digit))
    wait_game(page, f"g.values[{blank}] === {digit}")
    page.keyboard.press("Backspace")
    wait_game(page, f"g.values[{blank}] === 0")
    page.keyboard.press("Control+z")
    wait_game(page, f"g.values[{blank}] === {digit}")
    page.keyboard.press("Control+Shift+z")
    wait_game(page, f"g.values[{blank}] === 0")
    page.keyboard.press("n")
    assert "is-active" in (page.locator(".tool-button").filter(has_text="笔记").get_attribute("class") or "")
    page.keyboard.press("n")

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


def test_backup_roundtrip(browser, url):
    if browser.browser_type.name != "chromium":
        return
    source_context, source_page, source_errors = make_page(browser)
    load(source_page, url)
    game = read_game(source_page)
    blank = next(index for index, value in enumerate(game["puzzle"]) if value == 0)
    fill_correct_cell(source_page, blank, game["solution"][blank])
    wait_game(source_page, f"g.values[{blank}] === {game['solution'][blank]}")
    source_page.locator(".hero-actions .small-action").filter(has_text="设置").click()
    source_page.wait_for_selector(".sheet-root", timeout=5000)
    source_page.get_by_text("数据备份与恢复", exact=True).click()
    source_page.wait_for_selector(".backup-section", timeout=5000)
    with source_page.expect_download(timeout=10000) as download_info:
        source_page.get_by_text("下载备份文件", exact=True).click()
    downloaded = json.loads(Path(download_info.value.path()).read_text(encoding="utf-8"))
    assert downloaded["kind"] == "backup"
    assert downloaded["data"]["game"]["puzzle"] == game["puzzle"]
    assert len(downloaded["data"]["library"]["entries"]) >= 1
    source_page.get_by_text("复制备份 JSON", exact=True).click()
    source_page.wait_for_timeout(300)
    backup_text = source_page.evaluate("navigator.clipboard.readText()")
    backup = json.loads(backup_text)
    assert backup["kind"] == "backup"
    assert backup["data"]["game"]["puzzle"] == game["puzzle"]
    assert len(backup["data"]["library"]["entries"]) >= 1
    assert not source_errors, source_errors
    source_context.close()

    restored_context, restored_page, restored_errors = make_page(browser)
    load(restored_page, url)
    restored_page.locator(".hero-actions .small-action").filter(has_text="设置").click()
    restored_page.wait_for_selector(".sheet-root", timeout=5000)
    restored_page.get_by_text("数据备份与恢复", exact=True).click()
    restored_page.wait_for_selector(".backup-textarea", timeout=5000)
    restored_page.locator(".backup-textarea textarea").fill(backup_text)
    restored_page.locator(".backup-section").filter(has_text="恢复备份").locator(".backup-button").click()
    restored_page.wait_for_selector("uni-modal", timeout=5000)
    with restored_page.expect_navigation(wait_until="domcontentloaded", timeout=15000):
        restored_page.locator("uni-modal").get_by_text("覆盖恢复", exact=True).last.click()
    restored_page.wait_for_selector(".cell", timeout=60000)
    restored_page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    restored_page.wait_for_timeout(300)
    restored = read_game(restored_page)
    assert restored["puzzle"] == game["puzzle"]
    assert restored["values"][blank] == game["solution"][blank]
    entries = read_storage(restored_page, LIBRARY_KEY)["entries"]
    assert any(entry["game"]["puzzle"] == game["puzzle"] for entry in entries)
    assert not restored_errors, restored_errors
    restored_context.close()


def test_pwa_offline(browser, url):
    if browser.browser_type.name != "chromium":
        return
    context, page, errors = make_page(browser)
    load(page, url)
    assert page.locator('link[rel="manifest"]').count() == 1
    page.wait_for_function(
        "navigator.serviceWorker && navigator.serviceWorker.ready && navigator.serviceWorker.controller !== null",
        timeout=15000,
    )
    context.set_offline(True)
    page.reload(wait_until="domcontentloaded", timeout=60000)
    page.wait_for_selector(".cell", timeout=60000)
    page.wait_for_selector(".loading-mask", state="detached", timeout=60000)
    page.wait_for_timeout(300)
    assert page.locator(".mode-title").inner_text() == "标准数独"
    assert page.locator(".cell").count() == 81
    previous_puzzle = read_game(page)["puzzle"]
    previous_key = ",".join(str(value) for value in previous_puzzle)
    page.locator(".hero-actions .small-action").filter(has_text="新题").click()
    page.wait_for_selector(".sheet-root", timeout=5000)
    page.locator(".sheet-root .primary-button").filter(has_text="生成新题").click()
    wait_game(page, f"g.puzzle.join(',') !== '{previous_key}'")
    assert read_game(page)["puzzle"] != previous_puzzle
    assert not errors, errors
    context.set_offline(False)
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
                test_backup_roundtrip(browser, url)
                test_pwa_offline(browser, url)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("uni-app H5 feature checks passed.")


if __name__ == "__main__":
    main()
