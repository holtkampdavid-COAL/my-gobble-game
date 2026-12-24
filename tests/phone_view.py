"""Run with Python Playwright and Chromium installed, from the repo root."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


def check_view(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(120_000)
    # Step the game's clock independently of the speed of headless WebGL.
    page.add_init_script("""
        const raf = window.requestAnimationFrame;
        window.requestAnimationFrame = cb => {
          if (cb.name !== 'frame') return raf(cb);
          window.drawTestFrame = cb;
          return 1;
        };
    """)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__t && !document.querySelector('#play').disabled", polling=100)
    assert page.locator('#modes, [data-v="easy"], [data-v="normal"]').count() == 0
    assert page.locator('#pmul, #pmulV, [aria-label="Points boost"]').count() == 0
    assert page.locator('#wins .opt').count() == 2
    page.evaluate("""() => {
      document.querySelector('#play').click();
      document.querySelector('#name').value = 'Camera test';
      document.querySelector('#next2').click();
    }""")
    for school, neighborhood in {
        "juliana": "Edison Park", "queens": "Sauganash",
        "smow": "Wildwood", "ic": "Norwood Park",
    }.items():
        tile = page.locator(f'#schoolMaps [data-school="{school}"]')
        label = tile.locator('small')
        assert label.is_visible() and label.inner_text() == neighborhood
        tile.evaluate("el => el.click()")
        assert tile.get_attribute("aria-pressed") == "true"
        assert page.locator('#go3').is_enabled()
        assert neighborhood in page.locator('#schoolInfo').inner_text()
    page.evaluate("document.querySelector('#go3').click()")
    page.wait_for_function("!!__t.player", polling=100)
    page.evaluate("""() => {
      const t = __t;
      if (!t.renderer) throw Error('WebGL is required for this test');
      t.renderer.shadowMap.enabled = false;
      window.inspectFrame = () => {
        drawTestFrame(0);
        const types = new Set(['bungalow','threeflat','victorian','shop','storefront','house','npSchool','tree','bush']);
        const models = t.objs.filter(o => types.has(o.k) && !o.gone);
        return {
          distance: t.cam.D,
          count: models.length,
          props: t.objs.filter(o => o.r < 8 && o.im.visible).length,
          changed: models.filter(o => o.im.geometry !== t.getGeo(o.k, o.v)).length,
        };
      };
    }""")
    assert page.evaluate("[15,21,26].map(__t.lvPts)") == [420, 840, 1655]
    assert page.evaluate("__t.lvPts(30) <= 3000 && __t.lvPts(31) > 3000")

    def inspect(label):
        frame = page.evaluate("inspectFrame()")
        print(label, frame)
        assert frame["count"] > 0 and frame["changed"] == 0 and frame["props"] > 0, frame
        return frame["distance"]

    assert inspect("opening") > 1600
    # Sample both rises between opponents, then land on the player.
    for ticks in (248, 143):
        page.evaluate("n => __t.tick(n)", ticks)
        assert inspect("flight") <= 1210
    page.evaluate("__t.tick(234)")
    for level in (1, 23, 32, 37):
        page.evaluate("""level => {
          __t.setLevel(__t.player, level);
          __t.tick(95);
        }""", level)
        distance = inspect(level)
        if level >= 23:
            assert distance > 1150

    # The player can be eaten under the only available rules.
    assert page.evaluate("""() => {
      const t = __t, bot = t.holes.find(h => h.bot);
      t.holes.forEach((h,i) => Object.assign(h, {alive:true, starT:0, x:400+i*800, y:1800}));
      t.setLevel(t.player, 1);
      t.setLevel(bot, 15);
      bot.x = t.player.x;
      t.tick(1);
      return !t.player.alive && t.player.respawn > 0;
    }""")
    assert not errors, errors


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = playwright.chromium.launch(
            executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        try:
            phone = browser.new_page(viewport={"width": 390, "height": 844},
                                     device_scale_factor=2, is_mobile=True, has_touch=True)
            check_view(phone, f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()
