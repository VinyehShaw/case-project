(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;

  /* ---- Scroll reveal (also drives bar chart) ---- */
  document.querySelectorAll(".bars .bar").forEach(function (bar, i) {
    bar.style.setProperty("--i", i);
  });

  var revealEls = document.querySelectorAll(".reveal");
  if (!hasIO) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        // Also reveal elements that were scrolled past between frames (fast scroll / anchor jumps).
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        entry.target.classList.add("is-visible");
        entry.target.querySelectorAll(".count").forEach(countUp);
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });

    // IntersectionObserver never fires for an element jumped over in a single frame
    // (fast scroll, anchor links), so sweep anything already above the fold.
    var pending = false;
    var sweep = function () {
      pending = false;
      var vh = window.innerHeight;
      document.querySelectorAll(".reveal:not(.is-visible)").forEach(function (el) {
        if (el.getBoundingClientRect().top < vh) {
          el.classList.add("is-visible");
          el.querySelectorAll(".count").forEach(countUp);
          io.unobserve(el);
        }
      });
    };
    window.addEventListener("scroll", function () {
      if (!pending) { pending = true; requestAnimationFrame(sweep); }
    }, { passive: true });
  }

  /* ---- Stat count-up (final value is already in the HTML) ---- */
  function countUp(el) {
    if (reduceMotion || el.dataset.done) return;
    el.dataset.done = "1";
    var target = parseFloat(el.dataset.target);
    var decimals = parseInt(el.dataset.decimals || "0", 10);
    var fmt = function (v) {
      return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    };
    var final = fmt(target);
    el.style.minWidth = el.offsetWidth + "px";
    el.style.display = "inline-block";
    var start = null, dur = 1100;
    function tick(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? fmt(target * eased) : final;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---- Nav: border on scroll + active section ---- */
  var nav = document.getElementById("top-nav");
  var onScroll = function () { nav.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (hasIO) {
    var links = {};
    document.querySelectorAll(".nav__links a").forEach(function (a) {
      links[a.getAttribute("href").slice(1)] = a;
    });
    var sectionFor = function (id) {
      var el = document.getElementById(id);
      return el && el.id === "agent-demo" ? el.closest("section") : el;
    };
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.dataset.navId;
        Object.keys(links).forEach(function (k) {
          links[k].classList.toggle("is-active", k === id);
          if (k === id) links[k].setAttribute("aria-current", "true");
          else links[k].removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(links).forEach(function (id) {
      var s = sectionFor(id);
      if (s) { s.dataset.navId = id; navIO.observe(s); }
    });
  }

  /* ---- KaTeX ---- */
  function renderMath() {
    if (!window.katex) return;
    var eq = document.getElementById("reward-eq");
    if (eq) {
      try {
        window.katex.render(eq.dataset.tex, eq, { displayMode: true, throwOnError: false });
      } catch (e) { /* keep plain-text fallback */ }
    }
    document.querySelectorAll(".terms dt[data-tex]").forEach(function (dt) {
      try { window.katex.render(dt.dataset.tex, dt, { throwOnError: false }); } catch (e) { /* fallback */ }
    });
  }
  if (window.katex) renderMath();
  else window.addEventListener("load", renderMath);

  /* ---- BibTeX copy ---- */
  var status = document.getElementById("copy-status");
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = document.querySelector(btn.dataset.copy);
      if (!src) return;
      var text = src.textContent;
      var label = btn.querySelector(".bib__label");
      var done = function () {
        btn.classList.add("is-done");
        label.textContent = "Copied";
        if (status) status.textContent = "BibTeX copied to clipboard";
        setTimeout(function () {
          btn.classList.remove("is-done");
          label.textContent = "Copy";
          if (status) status.textContent = "";
        }, 1800);
      };
      var fallback = function () {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { /* no-op */ }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
    });
  });
})();

(function () {
  "use strict";
  var box = null;

  function openLightbox(img) {
    box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Enlarged image");
    var big = document.createElement("img");
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || "";
    box.appendChild(big);
    box.addEventListener("click", closeLightbox);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(box);
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!box) return;
    box.remove();
    box = null;
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = "";
  }

  function onKey(e) {
    if (e.key === "Escape") closeLightbox();
  }

  document.addEventListener("click", function (e) {
    var img = e.target && e.target.closest ? e.target.closest(".xp__fig") : null;
    if (img) {
      e.preventDefault();
      openLightbox(img);
    }
  });
})();

(function () {
  "use strict";
  var body = document.querySelector(".abstract__body");
  if (!body) return;
  var toggles = document.querySelectorAll("[data-abstract-open]");

  function setOpen(open) {
    body.classList.toggle("is-open", open);
    toggles.forEach(function (btn) {
      btn.setAttribute("aria-expanded", String(open));
      if (btn.querySelector(".abstract__chev") || btn.classList.contains("pill--ghost")) {
        btn.firstChild.textContent = open ? "Hide the abstract" : "Read the abstract";
      }
    });
  }

  toggles.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var open = !body.classList.contains("is-open");
      setOpen(open);
      if (open) {
        document.getElementById("abstract").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
})();

(function () {
  "use strict";
  var btn = document.querySelector("[data-watch-demo]");
  if (!btn) return;
  btn.addEventListener("click", function () {
    var sec = document.getElementById("explainer");
    var xp = document.querySelector("[data-xp-root]");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    if (xp) xp.dispatchEvent(new CustomEvent("xp:play"));
  });
})();

/* ---- Introduction video: poster + play button, replay at the end, chapter bar below ---- */
(function () {
  "use strict";
  var box = document.querySelector("[data-intro-video]");
  if (!box) return;
  var v = box.querySelector("video"), btn = box.querySelector(".intro-video__play:not(.intro-video__replay)"), again = box.querySelector(".intro-video__replay");
  if (!v || !btn) return;
  v.controls = false; btn.hidden = false; box.classList.add("is-idle");
  var start = function () {
    if (!box.classList.contains("is-idle")) return;
    box.classList.remove("is-idle"); btn.hidden = true; v.controls = true;
  };
  var play = function () { start(); var p = v.play(); if (p && p.catch) p.catch(function () {}); };
  btn.addEventListener("click", play);
  v.addEventListener("click", function () { if (box.classList.contains("is-idle")) play(); });
  v.addEventListener("play", function () { start(); box.classList.remove("is-ended"); if (again) again.hidden = true; });
  v.addEventListener("ended", function () { box.style.backgroundImage = "url(" + v.poster + ")"; box.classList.add("is-ended"); if (again) again.hidden = false; });
  if (again) again.addEventListener("click", function () { v.currentTime = 0; play(); });

  var chap = document.querySelector("[data-intro-chapters]");
  if (!chap) return;
  var items = Array.prototype.slice.call(chap.querySelectorAll("button[data-t]"));
  var T = items.map(function (b) { return parseFloat(b.dataset.t); });
  var dur = function () { return v.duration || parseFloat(chap.dataset.duration); };
  var rail = chap.querySelector(".intro-chapters__rail"), list = chap.querySelector(".intro-chapters__list");
  var segs = T.map(function (t, i) {
    var s = document.createElement("span"); s.className = "intro-chapters__seg";
    s.style.flexGrow = ((i + 1 < T.length ? T[i + 1] : dur()) - t).toFixed(2);
    s.appendChild(document.createElement("span")).className = "intro-chapters__fill";
    rail.appendChild(s); return s;
  });
  var pendingT = null;                                       // a jump requested before the video has loaded
  var seek = function (t) {
    if (v.readyState >= 1) v.currentTime = t;
    else { pendingT = t; v.addEventListener("loadedmetadata", function () { v.currentTime = t; }, { once: true }); }
    play();
  };
  v.addEventListener("seeked", function () { pendingT = null; });
  items.forEach(function (b, i) { b.addEventListener("click", function () { seek(T[i] + 0.15); }); });
  rail.addEventListener("click", function (e) {
    var r = rail.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur());
  });
  var cur = -1;
  var paint = function () {
    if (box.classList.contains("is-idle")) return;
    var t = pendingT !== null ? pendingT : v.currentTime, d = dur(), k = 0;
    segs.forEach(function (s, i) {
      var a = T[i], b = i + 1 < T.length ? T[i + 1] : d;
      s.firstChild.style.width = (Math.max(0, Math.min(1, (t - a) / (b - a))) * 100).toFixed(2) + "%";
      if (t >= a - 0.05) k = i;
    });
    if (k === cur) return;
    cur = k;
    items.forEach(function (b, i) { b.classList.toggle("is-current", i === k); if (i === k) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    var it = items[k], lr = list.getBoundingClientRect(), br = it.getBoundingClientRect();   // keep the current chapter in view (scrolls the row only)
    if (br.left < lr.left || br.right > lr.right) list.scrollTo({ left: list.scrollLeft + br.left - lr.left - 8, behavior: "smooth" });
  };
  var raf = 0;
  var loop = function () { paint(); raf = v.paused ? 0 : requestAnimationFrame(loop); };
  v.addEventListener("play", function () { if (!raf) raf = requestAnimationFrame(loop); });
  v.addEventListener("timeupdate", paint); v.addEventListener("seeked", paint);
})();

/* ---- Compact hero: folds a few seconds after load (or as soon as the reader scrolls down), unfolds when the reader
        scrolls back up past the top or presses "Show full header" ---- */
(function () {
  "use strict";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var hero = document.querySelector(".hero"), box = document.querySelector("[data-intro-video]"), btn = hero && hero.querySelector(".hero__restore");
  if (!hero || !box || !btn) return;
  var compact = false, lockUntil = 0, lastY = window.scrollY, playing = false;
  var set = function (on) {
    if (on === compact) return;
    compact = on; lockUntil = Date.now() + 950;            // the layout animates for 0.9 s; ignore scroll caused by it
    if (on) btn.hidden = false;
    hero.classList.toggle("is-compact", on);
  };
  var v = box.querySelector("video"); if (v) v.addEventListener("play", function () { playing = true; });
  setTimeout(function () {
    if (window.scrollY > 40 || playing) return;
    if (box.getBoundingClientRect().bottom <= window.innerHeight - 8) return;   // already fully on screen
    set(true);
  }, 3500);
  window.addEventListener("scroll", function () {
    var y = window.scrollY, dy = y - lastY; lastY = y;
    if (Date.now() < lockUntil) return;
    if (dy > 2 && y > 4) set(true);
    else if (dy < -2 && y < 12) set(false);
  }, { passive: true });
  var atTopUp = function () { if (window.scrollY <= 0 && Date.now() >= lockUntil) set(false); };
  window.addEventListener("wheel", function (e) { if (e.deltaY < -4) atTopUp(); }, { passive: true });
  var ty = null;
  window.addEventListener("touchstart", function (e) { ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", function (e) { if (ty !== null && e.touches[0].clientY - ty > 30) atTopUp(); }, { passive: true });
  window.addEventListener("keydown", function (e) { if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "Home") atTopUp(); });
  btn.addEventListener("click", function () { set(false); });
})();
