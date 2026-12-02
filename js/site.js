/* HWH editorial portfolio — original motion layer.
   Window-based Lenis + GSAP 3 (ScrollTrigger, SplitText, DrawSVG).
   No MotionPath / CustomEase / CustomBounce. No Two26 scripts. */
(function () {
  "use strict";

  var BP = { md: 760, lg: 1100 };
  var SKIP_KEY = "hwh_navigated";
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduced = function () { return mqReduce.matches; };
  var mqCoarse = window.matchMedia("(pointer: coarse)");
  var NAV_CLEAR = 104;
  /* GSAP 3 attaches an object with .to/.timeline, not a callable function. */
  var hasGsap = function () { return !!(window.gsap && typeof window.gsap.to === "function"); };
  var hasPlugin = function (name) {
    return hasGsap() && !!(gsap.plugins && (gsap.plugins[name] || window[name]));
  };
  var heroNotified = false;
  var lenis = null;
  var footerLanded = false;
  var lastScrollY = 0;
  var lastScrollT = performance.now();
  var scrollSpeed = 0;

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function navType() {
    var list = performance.getEntriesByType && performance.getEntriesByType("navigation");
    if (list && list[0]) return list[0].type;
    if (performance.navigation) {
      if (performance.navigation.type === 1) return "reload";
      if (performance.navigation.type === 2) return "back_forward";
    }
    return "navigate";
  }

  function markInSiteNav() {
    try { sessionStorage.setItem(SKIP_KEY, "1"); } catch (e) {}
  }
  function clearSkipFlag() {
    try { sessionStorage.removeItem(SKIP_KEY); } catch (e) {}
  }
  function hasSkipFlag() {
    try { return sessionStorage.getItem(SKIP_KEY) === "1"; } catch (e) { return false; }
  }
  function shouldSkipLoader() {
    // In-site same-origin navigation skips; hard reload always plays.
    return hasSkipFlag() && navType() !== "reload";
  }

  function bindInSiteLinks() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      if (a.hasAttribute("download") || a.target === "_blank") return;
      if (a.getAttribute("href").indexOf("#") === 0) return;
      try {
        var url = new URL(a.href, location.href);
        if (url.origin === location.origin) markInSiteNav();
      } catch (err) {}
    });
    window.addEventListener("pagehide", function () {
      // keep flag if we already set it on click
    });
  }

  /* ---------- Lenis on window ---------- */
  function initLenis() {
    if (reduced()) return;
    if (typeof Lenis !== "function") return;
    lenis = new Lenis({
      wrapper: window,
      content: document.documentElement,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: false
    });
    if (hasGsap()) {
      lenis.on("scroll", function () {
        if (window.ScrollTrigger) ScrollTrigger.update();
      });
      gsap.ticker.add(function (time) {
        if (lenis) lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      function raf(t) {
        if (lenis) lenis.raf(t);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }
    window.__hwhLenis = lenis;
  }

  function stopScroll() {
    if (lenis && lenis.stop) lenis.stop();
    document.documentElement.classList.add("is-locked");
    document.body.classList.add("is-locked");
  }
  function startScroll() {
    document.documentElement.classList.remove("is-locked");
    document.body.classList.remove("is-locked");
    if (lenis && lenis.start) lenis.start();
  }

  function registerPlugins() {
    if (!hasGsap()) return false;
    var plugs = [];
    if (window.ScrollTrigger) plugs.push(ScrollTrigger);
    if (window.SplitText) plugs.push(SplitText);
    if (window.DrawSVGPlugin) plugs.push(DrawSVGPlugin);
    if (plugs.length) gsap.registerPlugin.apply(gsap, plugs);
    return true;
  }

  function setDraw(el, val) {
    // val like "0%" or "100%" or "0% 100%"
    if (hasPlugin("DrawSVGPlugin") || window.DrawSVGPlugin) {
      gsap.set(el, { drawSVG: val });
      return;
    }
    qsa(el.tagName ? el : "path", typeof el === "string" ? qs(el) : el.parentNode || document).forEach(function () {});
    var nodes = el.length !== undefined && !el.tagName ? el : [el];
    Array.prototype.forEach.call(nodes, function (n) {
      if (!n || !n.getTotalLength) return;
      var len = n.getTotalLength();
      n.style.strokeDasharray = String(len);
      if (val === "0%" || val === 0 || val === "0") n.style.strokeDashoffset = String(len);
      else n.style.strokeDashoffset = "0";
    });
  }

  function tweenDraw(el, vars) {
    var dur = vars.duration || 1;
    var ease = vars.ease || "none";
    var delay = vars.delay || 0;
    var onComplete = vars.onComplete;
    if (hasPlugin("DrawSVGPlugin") || window.DrawSVGPlugin) {
      return gsap.to(el, {
        drawSVG: vars.to,
        duration: dur,
        ease: ease,
        delay: delay,
        stagger: vars.stagger,
        onComplete: onComplete
      });
    }
    var nodes = el.length !== undefined && !el.tagName ? el : [el];
    return gsap.to(nodes, {
      strokeDashoffset: vars.to === "0%" || vars.to === 0 ? function (i, n) {
        return n.getTotalLength ? n.getTotalLength() : 0;
      } : 0,
      duration: dur,
      ease: ease,
      delay: delay,
      stagger: vars.stagger,
      onComplete: onComplete
    });
  }

  /* ---------- Loader ---------- */
  function hideLoaderImmediate() {
    var el = qs("#loader");
    if (!el) return;
    el.classList.add("is-done");
    el.style.display = "none";
    startScroll();
  }

  function notifyHero(reason) {
    if (heroNotified) return;
    heroNotified = true;
    document.dispatchEvent(new CustomEvent("hwh:loaderdone", { detail: { reason: reason || "done" } }));
    playHero(reason);
    if (hasGsap() && window.ScrollTrigger) {
      try { ScrollTrigger.refresh(); } catch (e) {}
    }
  }

  function playLoader() {
    var el = qs("#loader");
    // Skip path: reduced motion, in-site nav (non-reload). Always clear the flag.
    if (!el || reduced() || shouldSkipLoader()) {
      clearSkipFlag(); // skip path writes the flag clearly
      hideLoaderImmediate();
      notifyHero("skip");
      return;
    }
    clearSkipFlag(); // play path also clears the flag, so a later hard refresh can play

    if (!hasGsap()) {
      hideLoaderImmediate();
      notifyHero("gsap-fail");
      return;
    }

    stopScroll();
    var mark = qs(".loader__mark", el);
    var guide = qs(".wm-guide", el);
    var letters = qsa(".wm-letters path", el);
    var wipeOpen = qs(".wipe-open", el);
    var wipeAccent = qs(".wipe-accent", el);

    gsap.set(letters, { opacity: 0, y: 16, transformOrigin: "50% 50%" });
    if (guide) setDraw(guide, "0%");
    if (wipeOpen) {
      // Keep wipes hidden during the wordmark so they don't cover it.
      setDraw(wipeOpen, "0%");
      if (wipeAccent) setDraw(wipeAccent, "0%");
    }

    var wordmarkDone = false;
    var pageLoaded = document.readyState === "complete";
    var forced = false;
    var exiting = false;

    function maybeExit() {
      if (exiting) return;
      if (wordmarkDone && pageLoaded) startExit();
    }

    var wordTl = gsap.timeline({
      onComplete: function () {
        wordmarkDone = true;
        maybeExit();
      }
    });
    wordTl.timeScale(1.15);

    if (guide) {
      if (window.DrawSVGPlugin) {
        wordTl.fromTo(guide, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "power2.inOut" });
      } else {
        setDraw(guide, "0%");
        wordTl.to(guide, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" });
      }
    }
    wordTl.to(letters, { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: "power3.out" }, "-=0.18");
    wordTl.to({}, { duration: 0.35 }); // hold the complete mark

    // 2s fallback if the wordmark timeline never completes
    window.setTimeout(function () {
      if (!wordmarkDone) {
        wordmarkDone = true;
        maybeExit();
      }
    }, 2000);

    function onLoad() {
      pageLoaded = true;
      maybeExit();
    }
    if (!pageLoaded) window.addEventListener("load", onLoad, { once: true });

    // 6s force exit
    window.setTimeout(function () {
      if (exiting) return;
      forced = true;
      wordmarkDone = true;
      pageLoaded = true;
      startExit();
    }, 6000);

    function startExit() {
      if (exiting) return;
      exiting = true;
      // Cover the viewport with the two strokes, then drop the solid curtain
      // so the page shows through as the strokes wipe away in opposite directions.
      if (wipeOpen && window.DrawSVGPlugin) {
        gsap.set(wipeOpen, { drawSVG: "100%" });
        if (wipeAccent) gsap.set(wipeAccent, { drawSVG: "100%" });
      } else if (wipeOpen) {
        setDraw(wipeOpen, "100%");
        if (wipeAccent) setDraw(wipeAccent, "100%");
      }
      el.style.background = "transparent";
      var exitTl = gsap.timeline({
        onComplete: function () {
          hideLoaderImmediate();
          notifyHero(forced ? "timeout" : "done");
        }
      });
      // Dual super-thick strokes wipe out in opposite directions, 0.65s.
      // Open color first; accent starts at 25% of that duration (~0.1625s).
      if (wipeOpen && window.DrawSVGPlugin) {
        exitTl.to(wipeOpen, { drawSVG: "0%", duration: 0.65, ease: "power2.in" }, 0);
        exitTl.to(wipeAccent, { drawSVG: "0%", duration: 0.65, ease: "power2.in" }, 0.65 * 0.25);
      } else if (wipeOpen) {
        var len1 = wipeOpen.getTotalLength ? wipeOpen.getTotalLength() : 3000;
        var len2 = wipeAccent && wipeAccent.getTotalLength ? wipeAccent.getTotalLength() : 3000;
        exitTl.to(wipeOpen, { strokeDashoffset: len1, duration: 0.65, ease: "power2.in" }, 0);
        if (wipeAccent) exitTl.to(wipeAccent, { strokeDashoffset: len2, duration: 0.65, ease: "power2.in" }, 0.65 * 0.25);
      } else {
        exitTl.to(el, { autoAlpha: 0, duration: 0.4 });
      }
      if (mark) exitTl.to(mark, { autoAlpha: 0, duration: 0.25 }, 0);
    }
  }

  /* ---------- Hero ---------- */
  function playHero(reason) {
    var title = qs(".hero__title");
    var rule = qs(".hero__rule-draw");
    function showRule() {
      if (!rule || !hasGsap()) return;
      if (window.DrawSVGPlugin) gsap.set(rule, { drawSVG: "100%" });
      else setDraw(rule, "100%");
    }
    function hideRule() {
      if (!rule || !hasGsap()) return;
      if (window.DrawSVGPlugin) gsap.set(rule, { drawSVG: "0%" });
      else setDraw(rule, "0%");
    }
    function showStatic() {
      if (title) title.classList.remove("is-waiting");
      showRule();
      if (!hasGsap()) return;
      gsap.set(title, { autoAlpha: 1, y: 0, filter: "none" });
      gsap.set(".hero__kicker, .hero__caption-text, .hero__meta, .hero__spine", { autoAlpha: 1, y: 0 });
    }
    if (!hasGsap() || reduced()) {
      showStatic();
      return;
    }
    hideRule();
    function run() {
      if (title) title.classList.remove("is-waiting");
      var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      var kicker = qs(".hero__kicker");
      var capText = qs(".hero__caption-text");
      var meta = qs(".hero__meta");
      var spine = qs(".hero__spine");
      var lockup = title;
      /* One typographic event: the lockup lands as a unit, then the gold
         hairline draws (loader language). Support text follows, quieter. */
      if (lockup) {
        gsap.set(lockup, { autoAlpha: 0, y: 16, filter: "blur(8px)" });
        tl.to(lockup, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.95, ease: "power3.out" }, 0);
        tl.set(lockup, { filter: "none" });
      }
      if (rule) {
        if (window.DrawSVGPlugin) {
          tl.fromTo(rule, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "power2.inOut" }, 0.55);
        } else {
          setDraw(rule, "0%");
          var len = rule.getTotalLength ? rule.getTotalLength() : 120;
          tl.fromTo(rule, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, 0.55);
        }
      }
      if (capText) tl.fromTo(capText, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.55, ease: "power2.out" }, 1.05);
      if (kicker) tl.fromTo(kicker, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.55, ease: "power2.out" }, 1.12);
      if (spine) tl.fromTo(spine, { autoAlpha: 0 }, { autoAlpha: 0.82, duration: 0.7, ease: "power2.out" }, 1.2);
      if (meta) tl.fromTo(meta, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.65, ease: "power2.out" }, 1.28);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
    else run();
  }

  // Safety: never leave the hero title hidden if the loader event never fires.
  window.setTimeout(function () {
    if (!heroNotified) notifyHero("safety");
  }, 8000);

  /* ---------- Hero loop (SVG leaves) ---------- */
  function initHeroLoop() {
    if (reduced() || !hasGsap()) return;
    qsa(".hero-leaf").forEach(function (leaf, i) {
      gsap.to(leaf, {
        y: i % 2 === 0 ? -18 : 16,
        x: i % 2 === 0 ? 10 : -8,
        rotation: i % 2 === 0 ? 8 : -10,
        duration: 4 + i * 0.6,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut",
        delay: i * 0.3
      });
    });
  }

  /* ---------- Marquee textPath loop ---------- */
  function initMarquee() {
    if (reduced()) return;
    var texts = qsa(".marquee textPath, .marquee .mq-shift");
    if (!texts.length) return;
    if (!hasGsap()) return;
    texts.forEach(function (t) {
      gsap.to(t, {
        attr: { startOffset: "-50%" },
        duration: 40,
        ease: "none",
        repeat: -1
      });
    });
  }

  /* ---------- About pin + color ---------- */
  function initAbout() {
    var para = qs(".about-display");
    if (!para || !hasGsap() || !window.ScrollTrigger) return;
    if (reduced()) {
      para.style.color = "var(--ink)";
      qsa(".about-stage .sticker").forEach(function (s) { s.style.opacity = "1"; });
      return;
    }
    var run = function () {
      if (window.SplitText) {
        var split = new SplitText(para, { type: "chars,words" });
        gsap.set(split.chars, { color: "var(--wash)", display: "inline-block" });
        var tl = gsap.timeline();
        tl.to(split.chars, {
          color: "var(--accent)",
          scale: 1.12,
          rotation: function () { return gsap.utils.random(-4, 4); },
          duration: 1,
          stagger: 0.03,
          ease: "power1.out"
        });
        tl.to(split.chars, {
          color: "var(--ink)",
          scale: 1,
          rotation: 0,
          duration: 1,
          stagger: 0.03,
          ease: "power1.inOut"
        });
        qsa(".about-stage .sticker").forEach(function (s, i) {
          tl.fromTo(s, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out" }, 0.55 + i * 0.15);
        });
        ScrollTrigger.create({
          trigger: ".about-pin",
          start: "top " + NAV_CLEAR,
          end: "+=180%",
          pin: true,
          scrub: 0.8,
          animation: tl,
          anticipatePin: 1,
          refreshPriority: 10
        });
      } else {
        var tl2 = gsap.timeline();
        tl2.fromTo(para, { color: "var(--wash)" }, { color: "var(--ink)", duration: 1 });
        qsa(".about-stage .sticker").forEach(function (s, i) {
          tl2.to(s, { autoAlpha: 1, duration: 0.3, ease: "power3.out" }, 0.5 + i * 0.2);
        });
        ScrollTrigger.create({
          trigger: ".about-pin",
          start: "top " + NAV_CLEAR,
          end: "+=180%",
          pin: true,
          scrub: 1,
          animation: tl2,
          refreshPriority: 10
        });
      }
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(run);
    } else {
      run();
    }
  }

  /* ---------- Work card reveal on scroll ---------- */
  function initWorkReveal() {
    var cards = qsa(".work-card__media");
    if (!cards.length || !hasGsap() || !window.ScrollTrigger) return;
    if (reduced()) return;
    cards.forEach(function (media) {
      gsap.set(media, { scale: 1.08, clipPath: "inset(35% 35% 35% 35% round 40px)", rotateX: 8 });
      ScrollTrigger.create({
        trigger: media,
        start: "top 85%",
        once: true,
        onEnter: function () {
          gsap.to(media, {
            scale: 1,
            clipPath: "inset(0% 0% 0% 0% round 28px)",
            rotateX: 0,
            duration: 1.25,
            ease: "power3.out"
          });
        }
      });
    });
  }

  /* ---------- Work card hover: own brush mask ---------- */
  function brushPath(w, h) {
    // Original HWH calligraphic brush — not copied from Two26.
    var x0 = -w * 0.1, y0 = -h * 0.05;
    return "M " + x0 + " " + y0 +
      " C " + (w * 0.15) + " " + (h * 0.05) + ", " + (w * 0.25) + " " + (h * 0.55) + ", " + (w * 0.5) + " " + (h * 0.5) +
      " C " + (w * 0.78) + " " + (h * 0.44) + ", " + (w * 0.7) + " " + (h * 0.95) + ", " + (w * 1.08) + " " + (h * 1.05);
  }

  function initWorkHover(root) {
    var cards = qsa(".work-card", root || document);
    cards.forEach(function (card) {
      if (card.dataset.hwhHoverInit) return;
      card.dataset.hwhHoverInit = "1";
      var media = qs(".work-card__media", card);
      var imgB = qs(".img-b", card);
      var arrow = qs(".work-card__arrow", card);
      if (!media || !imgB) return;

      var svgNS = "http://www.w3.org/2000/svg";
      var svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("class", "work-card__svg");
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");
      svg.setAttribute("preserveAspectRatio", "none");
      var uid = "m" + Math.random().toString(36).slice(2, 8);
      var defs = document.createElementNS(svgNS, "defs");
      var mask = document.createElementNS(svgNS, "mask");
      mask.setAttribute("id", uid);
      var maskBg = document.createElementNS(svgNS, "rect");
      maskBg.setAttribute("width", "100%");
      maskBg.setAttribute("height", "100%");
      maskBg.setAttribute("fill", "black");
      var maskPath = document.createElementNS(svgNS, "path");
      maskPath.setAttribute("fill", "none");
      maskPath.setAttribute("stroke", "white");
      maskPath.setAttribute("stroke-linecap", "round");
      mask.appendChild(maskBg);
      mask.appendChild(maskPath);
      defs.appendChild(mask);
      var stroke = document.createElementNS(svgNS, "path");
      stroke.setAttribute("fill", "none");
      stroke.setAttribute("stroke", "rgba(247,243,234,0.85)");
      stroke.setAttribute("stroke-linecap", "round");
      svg.appendChild(defs);
      svg.appendChild(stroke);
      media.appendChild(svg);
      imgB.style.mask = "url(#" + uid + ")";
      imgB.style.webkitMask = "url(#" + uid + ")";
      imgB.style.opacity = "1";

      function layout() {
        var r = media.getBoundingClientRect();
        var w = r.width || 400, h = r.height || 300;
        svg.setAttribute("viewBox", "0 0 " + w + " " + h);
        var d = brushPath(w, h);
        stroke.setAttribute("d", d);
        maskPath.setAttribute("d", d);
        var sw = Math.max(w, h) * 0.55;
        stroke.setAttribute("stroke-width", String(sw * 0.22));
        maskPath.setAttribute("stroke-width", String(sw));
        [stroke, maskPath].forEach(function (p) {
          try {
            var len = p.getTotalLength();
            p.style.strokeDasharray = String(len);
            p.style.strokeDashoffset = String(len);
            p._len = len;
          } catch (err) { p._len = 1000; }
        });
      }
      layout();
      window.addEventListener("resize", layout);

      var tl = null;
      function buildTl() {
        if (!hasGsap()) return null;
        var t = gsap.timeline({ paused: true });
        t.fromTo(stroke, { strokeDashoffset: stroke._len || 1000 }, { strokeDashoffset: 0, duration: 0.8, ease: "power3.inOut" }, 0);
        t.fromTo(maskPath, { strokeDashoffset: maskPath._len || 1000 }, { strokeDashoffset: 0, duration: 0.9, ease: "power3.inOut" }, 0.28);
        if (arrow) {
          t.fromTo(arrow, { rotate: 0 }, { rotate: -40, duration: 0.22, ease: "power3.out" }, 0);
          t.to(arrow, { rotate: 0, duration: 0.45, ease: "power3.out" }, 0.24);
        }
        return t;
      }

      var open = false;
      function enter() {
        if (reduced()) {
          gsap && gsap.set(maskPath, { strokeDashoffset: 0 });
          return;
        }
        if (!tl) tl = buildTl();
        if (!tl) return;
        tl.timeScale(1).play();
        open = true;
      }
      function leave() {
        if (reduced()) return;
        if (!tl) return;
        tl.timeScale(1.3).reverse();
        open = false;
      }

      var link = card.tagName === "A" ? card : qs("a", card) || card;
      if (mqCoarse.matches) {
        // First tap toggles reveal; second tap (when open) navigates.
        link.addEventListener("click", function (e) {
          if (!open) {
            e.preventDefault();
            enter();
          }
        });
      } else {
        media.addEventListener("mouseenter", enter);
        card.addEventListener("mouseleave", leave);
        link.addEventListener("focusin", enter);
        link.addEventListener("focusout", leave);
      }
    });
  }

  /* ---------- Services path ---------- */
  function initServices() {
    var section = qs(".services");
    if (!section) return;
    var pin = qs(".services-pin", section) || section;
    var nodes = qsa(".service-node", section);
    if (!nodes.length) return;
    var compactMq = window.matchMedia("(max-width: " + (BP.md - 0.02) + "px)");
    var isCompact = function () { return compactMq.matches; };
    var motionTl = null;

    function getDraw() {
      var svgs = qsa(".services-path", section);
      var i, svg, d;
      for (i = 0; i < svgs.length; i++) {
        svg = svgs[i];
        if (window.getComputedStyle(svg).display === "none") continue;
        d = qs(".draw", svg);
        if (d) return d;
      }
      return qs(".services-path .draw", section);
    }

    function placeNodes() {
      var draw = getDraw();
      if (!draw) return;
      var svg = draw.closest("svg");
      if (!svg) return;
      try {
        var len = draw.getTotalLength();
        var box = svg.getBoundingClientRect();
        var originEl = nodes[0].offsetParent || pin;
        var origin = originEl.getBoundingClientRect();
        var vb = svg.viewBox.baseVal;
        if (!len || !vb.width) return;
        var n = nodes.length;
        var compact = isCompact();
        nodes.forEach(function (node, i) {
          var t = compact && n > 1 ? (i / (n - 1)) : ((i + 0.5) / n);
          var pt = draw.getPointAtLength(t * len);
          var x = box.left - origin.left + (pt.x / vb.width) * box.width;
          var y = box.top - origin.top + (pt.y / vb.height) * box.height;
          node.style.left = x + "px";
          node.style.top = y + "px";
          node.classList.toggle("is-left", pt.x / vb.width > 0.55);
        });
      } catch (err) {
        console.error("[HWH] placeNodes", err);
      }
    }

    function showAll(draw) {
      if (!draw) draw = getDraw();
      if (hasGsap() && window.DrawSVGPlugin) gsap.set(draw, { drawSVG: "100%" });
      else if (hasGsap()) setDraw(draw, "100%");
      nodes.forEach(function (n) {
        n.style.opacity = "1";
        n.style.transform = "";
      });
    }

    function bindMotion() {
      if (motionTl) {
        if (motionTl.scrollTrigger) motionTl.scrollTrigger.kill();
        motionTl.kill();
        motionTl = null;
      }
      var draw = getDraw();
      if (!draw) return;
      placeNodes();

      if (reduced() || !hasGsap()) {
        showAll(draw);
        return;
      }

      if (window.DrawSVGPlugin) gsap.set(draw, { drawSVG: "0%" });
      else setDraw(draw, "0%");
      gsap.set(nodes, { autoAlpha: 0 });

      var shown = {};
      var n = nodes.length;
      function revealAt(progress) {
        nodes.forEach(function (node, i) {
          var at = isCompact() && n > 1 ? (i / (n - 1)) : ((i + 0.5) / n);
          if (progress >= at && !shown[i]) {
            shown[i] = true;
            gsap.to(node, { autoAlpha: 1, duration: 0.5, ease: "power3.out" });
          }
        });
      }

      if (window.ScrollTrigger) {
        var work = qs("#work");
        var compact = isCompact();
        var tl = gsap.timeline({
          scrollTrigger: compact ? {
            /* Tall mobile rail scrolls as its own scene; do not pin or
               start while #work is still on screen (work section padding). */
            trigger: section,
            start: "top " + NAV_CLEAR,
            end: "bottom bottom",
            pin: false,
            scrub: 1.2,
            invalidateOnRefresh: true,
            refreshPriority: -10,
            onUpdate: function (self) { revealAt(self.progress); placeNodes(); },
            onRefresh: placeNodes
          } : {
            /* Desktop: start only after #work has fully left, then pin. */
            trigger: work || pin,
            start: work ? "bottom " + NAV_CLEAR : "top " + NAV_CLEAR,
            end: "+=130%",
            pin: section,
            pinSpacing: true,
            scrub: 1.2,
            anticipatePin: 0,
            invalidateOnRefresh: true,
            refreshPriority: -10,
            onUpdate: function (self) { revealAt(self.progress); placeNodes(); },
            onRefresh: placeNodes
          }
        });
        if (window.DrawSVGPlugin) tl.to(draw, { drawSVG: "100%", duration: 1, ease: "none" }, 0);
        else tl.to(draw, { strokeDashoffset: 0, duration: 1, ease: "none" }, 0);
        motionTl = tl;
      } else {
        if (window.DrawSVGPlugin) gsap.set(draw, { drawSVG: "100%" });
        revealAt(1);
      }
    }

    bindMotion();
    var lastCompact = isCompact();
    function onResize() {
      placeNodes();
      var now = isCompact();
      if (now !== lastCompact) {
        lastCompact = now;
        bindMotion();
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      }
    }
    window.addEventListener("resize", onResize);
    if (compactMq.addEventListener) compactMq.addEventListener("change", onResize);
    else if (compactMq.addListener) compactMq.addListener(onResize);
    document.addEventListener("hwh:loaderdone", placeNodes);
    window.addEventListener("load", function () { placeNodes(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
    window.setTimeout(placeNodes, 120);
    window.setTimeout(placeNodes, 600);
    window.setTimeout(placeNodes, 1400);
  }

  /* ---------- Testimonials stack ---------- */
  function initTestimonials() {
    var stage = qs(".t-stage");
    if (!stage) return;
    var cards = qsa(".t-card", stage);
    var dots = qsa(".t-dots span", stage.parentNode || document);
    if (!cards.length) return;
    var n = cards.length;
    var i = 0;
    var locked = false;
    var cursor = qs(".t-cursor");

    function layout(instant) {
      cards.forEach(function (c, idx) {
        var rel = (idx - i + n) % n;
        var rot = rel === 0 ? 0 : (rel % 2 === 1 ? -6 : 7);
        var y = rel * 8;
        var z = n - rel;
        var x = rel === 0 ? 0 : (rel % 2 === 1 ? -10 : 12);
        if (hasGsap() && !instant && !reduced()) {
          gsap.to(c, { rotate: rot, y: y, x: x, duration: 0.38, ease: "power2.out" });
        } else {
          c.style.transform = "translate(" + x + "px," + y + "px) rotate(" + rot + "deg)";
        }
        c.style.zIndex = String(z);
        c.setAttribute("aria-hidden", rel === 0 ? "false" : "true");
      });
      dots.forEach(function (d, idx) { d.classList.toggle("is-on", idx === i); });
    }
    layout(true);

    function next() {
      if (locked) return;
      locked = true;
      var cur = cards[i];
      if (hasGsap() && !reduced()) {
        gsap.to(cur, {
          y: -220, autoAlpha: 0.4, duration: 0.28, ease: "power2.in",
          onComplete: function () {
            i = (i + 1) % n;
            layout(true);
            gsap.fromTo(cur, { y: 80 }, { y: (n - 1) * 8, autoAlpha: 1, duration: 0.28, ease: "power2.out",
              onComplete: function () { locked = false; layout(false); } });
          }
        });
      } else {
        i = (i + 1) % n; layout(true); locked = false;
      }
    }
    function prev() {
      if (locked) return;
      locked = true;
      var ni = (i - 1 + n) % n;
      var incoming = cards[ni];
      if (hasGsap() && !reduced()) {
        gsap.set(incoming, { y: 220, autoAlpha: 1, zIndex: n + 2 });
        gsap.to(incoming, {
          y: 0, rotate: 0, duration: 0.38, ease: "power2.out",
          onComplete: function () { i = ni; locked = false; layout(false); }
        });
      } else {
        i = ni; layout(true); locked = false;
      }
    }

    stage.addEventListener("click", function (e) {
      var r = stage.getBoundingClientRect();
      if ((e.clientY - r.top) < r.height / 2) next();
      else prev();
    });

    var startY = 0, startX = 0, tracking = false;
    stage.addEventListener("pointerdown", function (e) {
      tracking = true; startY = e.clientY; startX = e.clientX;
    });
    stage.addEventListener("pointerup", function (e) {
      if (!tracking) return;
      tracking = false;
      var dy = e.clientY - startY, dx = e.clientX - startX;
      if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx) * 1.2) {
        if (dy < 0) next(); else prev();
      }
    });

    if (cursor && !mqCoarse.matches && !reduced()) {
      var dir = "up";
      window.addEventListener("pointermove", function (e) {
        var r = stage.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        cursor.style.opacity = inside ? "1" : "0";
        cursor.style.transform = "translate(" + (e.clientX - 28) + "px," + (e.clientY - 28) + "px)";
        if (inside) {
          var nextDir = (e.clientY - r.top) < r.height / 2 ? "up" : "down";
          if (nextDir !== dir) {
            dir = nextDir;
            cursor.setAttribute("data-dir", dir);
            cursor.innerHTML = dir === "up" ? "↑" : "↓";
          }
        }
      });
    }
  }

  /* ---------- FAQ: always one open, text then block ---------- */
  function initFaq() {
    var items = qsa(".faq-item");
    if (!items.length) return;
    function openItem(item, instant) {
      var current = qs(".faq-item.is-open");
      if (current === item) return; // already open, do not close
      if (current) closeItem(current, instant, function () { expand(item, instant); });
      else expand(item, instant);
    }
    function expand(item, instant) {
      item.classList.add("is-open");
      item.querySelector(".faq-item__q").setAttribute("aria-expanded", "true");
      var ans = qs(".faq-item__a", item);
      var q = qs(".faq-item__q", item);
      if (!hasGsap() || reduced() || instant) return;
      gsap.fromTo(ans, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out" });
      gsap.fromTo(q, { width: "100%" }, { width: window.innerWidth >= BP.md ? "50%" : "75%", duration: 0.35, ease: "power2.out" });
    }
    function closeItem(item, instant, done) {
      var ans = qs(".faq-item__a", item);
      var q = qs(".faq-item__q", item);
      var text = qs("p", ans) || ans;
      function finish() {
        item.classList.remove("is-open");
        q.setAttribute("aria-expanded", "false");
        if (done) done();
      }
      if (!hasGsap() || reduced() || instant) { finish(); return; }
      var tl = gsap.timeline({ onComplete: finish });
      // text first, then block, then widen the question
      tl.to(text, { autoAlpha: 0, y: -8, duration: 0.18, ease: "power2.in" });
      tl.to(ans, { autoAlpha: 0, scale: 0.96, height: 0, paddingTop: 0, paddingBottom: 0, duration: 0.2, ease: "power2.in" });
      tl.to(q, { width: "100%", duration: 0.22, ease: "power2.out" });
    }
    items.forEach(function (item) {
      qs(".faq-item__q", item).addEventListener("click", function () { openItem(item, false); });
    });
    if (!qs(".faq-item.is-open") && items[0]) {
      items[0].classList.add("is-open");
      items[0].querySelector(".faq-item__q").setAttribute("aria-expanded", "true");
    }
  }

  /* ---------- Footer scaleY from progress + speed ---------- */
  function initFooter() {
    var mark = qs(".footer-wordmark");
    var footer = qs(".site-footer");
    if (!mark || !footer || !hasGsap() || !window.ScrollTrigger) return;
    if (reduced()) return;
    gsap.set(mark, { transformOrigin: "50% 100%" });
    ScrollTrigger.create({
      trigger: footer,
      start: "top bottom",
      end: "bottom bottom",
      onUpdate: function (self) {
        var now = performance.now();
        var y = window.scrollY || 0;
        var dt = Math.max(16, now - lastScrollT);
        var v = (y - lastScrollY) / dt;
        lastScrollY = y;
        lastScrollT = now;
        scrollSpeed = v;
        var p = self.progress;
        var speedBoost = Math.max(0, v) * 10;
        var scale = Math.min(1.55, 1 + p * 0.42 + speedBoost * 0.18);
        if (p > 0.88) {
          if (!footerLanded) {
            footerLanded = true;
            gsap.to(mark, { scaleY: 1, duration: 0.85, ease: "elastic.out(1.2, 0.35)" });
          }
        } else {
          footerLanded = false;
          gsap.set(mark, { scaleY: scale });
        }
      }
    });
  }

  /* ---------- Contact layer: fixed + stop Lenis ---------- */
  function initContact() {
    var layer = qs("#contact");
    if (!layer) return;
    if (layer.dataset.hwhContactInit) return;
    layer.dataset.hwhContactInit = "1";
    var closeBtn = qs(".contact-close", layer);
    var wipe = qs(".contact-wipe path", layer);
    var inner = qsa(".contact-pop", layer);

    function open() {
      layer.classList.add("is-open");
      layer.classList.remove("is-painted");
      layer.setAttribute("aria-hidden", "false");
      stopScroll();
      var nav = qs(".site-nav");
      if (nav) nav.classList.add("is-invert");
      if (reduced() || !hasGsap()) {
        layer.classList.add("is-painted");
        if (inner) inner.forEach(function (n) { n.style.opacity = "1"; });
        return;
      }
      if (wipe) {
        if (window.DrawSVGPlugin) gsap.fromTo(wipe, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "power2.inOut" });
        else {
          setDraw(wipe, "0%");
          gsap.to(wipe, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" });
        }
      }
      gsap.fromTo(inner, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.07, ease: "power3.out", delay: 0.15 });
      window.setTimeout(function () { layer.classList.add("is-painted"); }, 500);
    }
    function close() {
      function hide() {
        layer.classList.remove("is-open");
        layer.classList.remove("is-painted");
        layer.setAttribute("aria-hidden", "true");
        startScroll();
        /* Recompute invert from the page, not the (now closed) overlay. */
        if (typeof window.__hwhUpdateNavTheme === "function") window.__hwhUpdateNavTheme();
      }
      if (reduced() || !hasGsap()) { hide(); return; }
      gsap.to(inner, { autoAlpha: 0, duration: 0.2, onComplete: hide });
    }

    qsa("[data-open-contact]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        open();
      });
    });
    if (closeBtn) closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && layer.classList.contains("is-open")) close();
    });
  }


  function initPointer() {
    if (mqCoarse.matches || reduced()) return;
    var el = qs(".hwh-pointer");
    if (!el) {
      el = document.createElement("div");
      el.className = "hwh-pointer";
      el.setAttribute("aria-hidden", "true");
      document.body.appendChild(el);
    }
    document.documentElement.classList.add("has-hwh-cursor");
    var x = 0, y = 0, cx = 0, cy = 0, on = false;
    window.addEventListener("pointermove", function (e) {
      x = e.clientX; y = e.clientY;
      if (!on) { on = true; el.classList.add("is-on"); cx = x; cy = y; }
    });
    window.addEventListener("pointerdown", function () { el.classList.add("is-press"); });
    window.addEventListener("pointerup", function () { el.classList.remove("is-press"); });
    window.addEventListener("pointerleave", function () { on = false; el.classList.remove("is-on"); });
    (function tick() {
      cx += (x - cx) * 0.28;
      cy += (y - cy) * 0.28;
      el.style.left = cx + "px";
      el.style.top = cy + "px";
      requestAnimationFrame(tick);
    })();
    window.__hwhPointer = el;
  }

  function initNavTheme() {
    var nav = qs(".site-nav");
    if (!nav) return;
    var darkSel = ".testimonials, .site-footer, .case-hero--brand, .case-hero--poster, .case-hero--illo, .contact-layer.is-open";
    function update() {
      var invert = false;
      qsa(darkSel).forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < 80 && r.bottom > 40) invert = true;
      });
      nav.classList.toggle("is-invert", invert);
      if (window.__hwhPointer) window.__hwhPointer.classList.toggle("is-invert", invert);
      var footer = qs(".site-footer");
      var away = false;
      if (footer) {
        var fr = footer.getBoundingClientRect();
        away = fr.top < window.innerHeight * 0.4 && fr.bottom > window.innerHeight * 0.7;
      }
      nav.classList.toggle("is-away", away);
    }
    window.__hwhUpdateNavTheme = update;
    update();
    window.addEventListener("scroll", update, { passive: true });
    if (lenis) lenis.on("scroll", update);
    window.addEventListener("resize", update);
  }

  /* ---------- Nav stroke + CTA magnetic, singleton ---------- */
  function initNavPills(root) {
    var scope = root || document;
    if (scope.dataset && scope.dataset.hwhNavInit) return;
    if (scope.dataset) scope.dataset.hwhNavInit = "1";
    // Case pages do not get stroke nav.
    if (document.body.classList.contains("is-case")) return;
    qsa(".nav-pill", scope).forEach(function (pill) {
      if (pill.dataset.hwhInit) return;
      pill.dataset.hwhInit = "1";
      var svg = qs(".nav-pill__stroke", pill);
      var path = svg && qs("rect, path", svg);
      if (!path || !hasGsap()) {
        pill.addEventListener("mouseenter", function () { pill.classList.add("is-hover"); });
        pill.addEventListener("mouseleave", function () { pill.classList.remove("is-hover"); });
        return;
      }
      var tl = gsap.timeline({ paused: true });
      if (window.DrawSVGPlugin) {
        gsap.set(path, { drawSVG: "0%" });
        tl.to(path, { drawSVG: "100%", duration: 0.35, ease: "power2.inOut" });
      }
      tl.to(pill, { backgroundColor: "var(--accent)", color: "var(--cream)", duration: 0.25 }, 0);
      function enter() { if (reduced()) { pill.classList.add("is-hover"); return; } tl.timeScale(1).play(); }
      function leave() { if (reduced()) { pill.classList.remove("is-hover"); return; } tl.timeScale(1.4).reverse(); }
      pill.addEventListener("mouseenter", enter);
      pill.addEventListener("mouseleave", leave);
      pill.addEventListener("focusin", enter);
      pill.addEventListener("focusout", leave);
    });
  }

  function initTalkButtons(root) {
    qsa(".btn-talk", root || document).forEach(function (btn) {
      if (btn.dataset.hwhInit) return;
      btn.dataset.hwhInit = "1";
      var fill = qs(".btn-talk__fill", btn);
      var arrow = qs(".btn-talk__dot", btn);
      var tl = null;
      var loop = null;
      if (hasGsap() && fill) {
        gsap.set(fill, { scale: 0, transformOrigin: "90% 50%" });
        tl = gsap.timeline({ paused: true });
        tl.to(fill, { scale: 1, duration: 0.4, ease: "power2.out" });
      }
      function enter() {
        if (reduced()) { btn.classList.add("is-hover"); return; }
        if (tl) tl.play();
        if (hasGsap() && arrow && !loop) {
          loop = gsap.to(arrow, { x: 4, duration: 0.35, yoyo: true, repeat: -1, ease: "power1.inOut" });
        }
      }
      function leave() {
        if (reduced()) { btn.classList.remove("is-hover"); return; }
        if (tl) tl.reverse();
        if (loop) { loop.kill(); loop = null; gsap.to(arrow, { x: 0, duration: 0.28, ease: "power3.out" }); }
        if (hasGsap()) gsap.to(btn, { x: 0, y: 0, duration: 0.4, ease: "power3.out" });
      }
      function move(e) {
        if (reduced() || mqCoarse.matches || !hasGsap()) return;
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.25;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.3;
        gsap.to(btn, { x: dx, y: dy, duration: 0.3, ease: "power2.out" });
      }
      btn.addEventListener("mouseenter", enter);
      btn.addEventListener("mouseleave", leave);
      btn.addEventListener("mousemove", move);
      btn.addEventListener("focusin", enter);
      btn.addEventListener("focusout", leave);
    });
  }

  function initChrome() {
    // Singleton: marks on the nav root and on each button.
    var nav = qs(".site-nav");
    if (nav && nav.dataset.hwhChromeInit) return;
    if (nav) nav.dataset.hwhChromeInit = "1";
    initNavPills(document);
    initTalkButtons(document);
    initContact();
  }

  function initPageShift() {
    if (!window.ScrollTrigger || !hasGsap()) return;
    var hero = qs(".hero");
    if (!hero) {
      document.body.classList.add("is-read");
      return;
    }
    ScrollTrigger.create({
      trigger: ".about-pin, .section, .work-grid",
      start: "top 80%",
      onEnter: function () { document.body.classList.add("is-read"); document.body.classList.remove("is-open"); },
      onLeaveBack: function () { document.body.classList.add("is-open"); document.body.classList.remove("is-read"); }
    });
  }

  function boot() {
    document.body.setAttribute('data-hwh-boot','1');
    bindInSiteLinks();
    registerPlugins();
    initLenis();
    initPointer();
    initChrome();
    playLoader();
    function safe(name, fn) {
      try { fn(); } catch (err) { console.error("[HWH] " + name + " failed", err); }
    }
    safe("heroLoop", initHeroLoop);
    safe("marquee", initMarquee);
    safe("about", initAbout);
    safe("workReveal", initWorkReveal);
    safe("workHover", initWorkHover);
    safe("services", initServices);
    safe("testimonials", initTestimonials);
    safe("faq", initFaq);
    safe("footer", initFooter);
    safe("pageShift", initPageShift);
    safe("navTheme", initNavTheme);
    function afterLayout() {
      if (window.ScrollTrigger) {
        try { ScrollTrigger.refresh(); } catch (e) {}
      }
      window.dispatchEvent(new Event("resize"));
    }
    window.addEventListener("load", afterLayout);
    document.addEventListener("hwh:loaderdone", afterLayout);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(afterLayout);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
