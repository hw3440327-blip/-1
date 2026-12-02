#!/usr/bin/env python3
"""Capture desktop screenshots of the HWH editorial portfolio."""
from pathlib import Path
import time
from playwright.sync_api import sync_playwright

OUT = Path("/workspace/hwh-editorial-portfolio-deliver/screenshots")
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:4173"
CHROME = "/usr/bin/google-chrome"

HIDE = """
.hwh-pointer, .loader { display: none !important; }
.hero__title.is-waiting { visibility: visible !important; }
html.has-hwh-cursor, html.has-hwh-cursor * { cursor: auto !important; }
"""

REVEAL_SERVICES = """
(() => {
  const draw = document.querySelector('.services-path .draw');
  const nodes = [...document.querySelectorAll('.service-node')];
  if (draw && window.gsap && window.DrawSVGPlugin) {
    gsap.set(draw, { drawSVG: '100%' });
  } else if (draw && draw.getTotalLength) {
    const len = draw.getTotalLength();
    draw.style.strokeDasharray = String(len);
    draw.style.strokeDashoffset = '0';
  }
  const place = () => {
    if (!draw) return;
    const svg = draw.closest('svg');
    const box = svg.getBoundingClientRect();
    const originEl = nodes[0] && (nodes[0].offsetParent || document.querySelector('.services-pin'));
    const origin = originEl.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const len = draw.getTotalLength();
    nodes.forEach((node, i) => {
      const pt = draw.getPointAtLength(((i + 0.5) / nodes.length) * len);
      const x = box.left - origin.left + (pt.x / vb.width) * box.width;
      const y = box.top - origin.top + (pt.y / vb.height) * box.height;
      node.style.left = x + 'px';
      node.style.top = y + 'px';
      node.style.opacity = '1';
      node.style.transform = 'translate(-50%, -50%) scale(1)';
      node.classList.toggle('is-left', pt.x / vb.width > 0.55);
    });
  };
  place();
})();
"""

def stab(page, ms=400):
    page.wait_for_timeout(ms)

def go(page, path):
    page.goto(BASE + path, wait_until="networkidle", timeout=30000)
    page.add_style_tag(content=HIDE)
    page.evaluate("() => { document.querySelectorAll('.loader').forEach(el => el.remove()); document.body.classList.remove('is-locked'); document.documentElement.classList.remove('is-locked'); }")
    # kill leftover lenis lock
    page.evaluate("() => { if (window.__hwhLenis && window.__hwhLenis.start) window.__hwhLenis.start(); }")
    stab(page, 500)

def shot(page, name, full=False):
    dest = OUT / name
    page.screenshot(path=str(dest), full_page=full, animations="disabled")
    print("wrote", dest, dest.stat().st_size)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
        )
        ctx = browser.new_context(
            viewport={"width": 1440, "height": 900},
            device_scale_factor=1,
            locale="zh-CN",
        )
        page = ctx.new_page()
        page.emulate_media(reduced_motion="reduce")  # skip loader path, stable frames

        go(page, "/")
        shot(page, "01-hero.png")

        page.locator("#work").scroll_into_view_if_needed()
        stab(page, 400)
        # nudge so heading + first row of cards are in frame
        page.evaluate("() => { const el = document.querySelector('#work'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 24); }")
        stab(page, 300)
        shot(page, "02-work-grid.png")

        page.evaluate(REVEAL_SERVICES)
        page.locator("#services").scroll_into_view_if_needed()
        page.evaluate("""() => {
          const el = document.querySelector('#services');
          if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8);
        }""")
        page.evaluate(REVEAL_SERVICES)
        stab(page, 400)
        # taller shot so the compact path + 7 nodes fit
        page.set_viewport_size({"width": 1440, "height": 1100})
        stab(page, 200)
        page.evaluate(REVEAL_SERVICES)
        shot(page, "03-services.png")
        page.set_viewport_size({"width": 1440, "height": 900})

        page.locator("#notes").scroll_into_view_if_needed()
        page.evaluate("() => { const el = document.querySelector('#notes'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 16); }")
        stab(page, 300)
        shot(page, "04-testimonials.png")

        page.locator("#faq").scroll_into_view_if_needed()
        page.evaluate("() => { const el = document.querySelector('#faq'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 16); }")
        stab(page, 300)
        shot(page, "05-faq.png")

        page.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
        stab(page, 500)
        shot(page, "06-footer.png")

        page.locator("[data-open-contact]").first.click()
        stab(page, 600)
        shot(page, "07-contact.png")
        # close if possible
        if page.locator(".contact-close").count():
            page.locator(".contact-close").click()
            stab(page, 200)

        go(page, "/work/jingjing.html")
        shot(page, "08-case-hero-illo.png")
        page.locator(".case-article").scroll_into_view_if_needed()
        page.evaluate("() => { const el = document.querySelector('.case-article'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8); }")
        stab(page, 300)
        shot(page, "09-case-article.png")

        go(page, "/work/yiting-chashi.html")
        shot(page, "10-case-hero-brand.png")

        go(page, "/work/wangqiu.html")
        shot(page, "11-case-hero-poster.png")

        go(page, "/work.html")
        page.evaluate("() => window.scrollTo(0, 0)")
        stab(page, 300)
        shot(page, "12-work-index.png")

        browser.close()
        print("done", sorted(p.name for p in OUT.glob('*.png')))

if __name__ == "__main__":
    main()
