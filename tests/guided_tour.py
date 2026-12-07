"""Run with python tests/guided_tour.py after installing Playwright and Chromium."""
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright


def verify(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    html = Path(__file__).resolve().parents[1] / "index.html"
    page.route("http://localhost/", lambda route: route.fulfill(path=html, content_type="text/html"))
    page.goto("http://localhost/")
    page.locator("#learn").click()

    def wait_title(title):
        page.wait_for_function(
            "text => document.querySelector('#lessonTitle').textContent === text",
            arg=title,
        )

    wait_title("加一圈声音")
    page.locator("#play").click()
    wait_title("继续演奏")
    page.locator("#play").click()
    wait_title("加一圈声音")

    count = int(page.locator("#lcount").inner_text())
    page.locator(".card[aria-describedby]").click()
    wait_title("听听新加的声部")
    assert int(page.locator("#lcount").inner_text()) == count + 1
    wait_title("把音乐推上去")
    page.locator("#build").click()
    wait_title("听这一段推进")
    page.locator("#coach").wait_for(state="hidden")
    assert page.locator("#lessonShade").is_hidden()
    assert page.locator("#play").get_attribute("aria-label") == "暂停"

    page.locator("#replayLesson").click()
    wait_title("加一圈声音")
    page.keyboard.press("Escape")
    assert page.locator("#coach").is_hidden()
    assert int(page.locator("#lcount").inner_text()) == count + 1
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=which("chromium"), args=["--disable-webgl"])
        for size in [(1440, 900), (390, 750)]:
            verify(browser, *size)
            print("Passed", size)
        browser.close()
