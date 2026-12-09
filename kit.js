/* =====================================================================
   Design OS kit · behaviour (built 27 Nov 2026)
   Load once, at the end of the body, with a script tag pointing at kit.js
   Everything wires itself from data- attributes. Nothing here is needed
   for the page to READ correctly: real prices and numbers live in the
   HTML, folds are <details>, the segmented control is plain radios.
   The script only adds motion and live maths on top.
   API: window.K  (see PATTERNS.md for every hook)
   ===================================================================== */
(function () {
  "use strict";
  var D = document, H = D.documentElement;
  var CLIENT = ["bkh", "aurian"];             /* client faces honour Reduce Motion */
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (s, r) { return (r || D).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var K = window.K = { quotes: {} };

  /* ---------- motion policy ---------- */
  function brand() { return H.getAttribute("data-brand") || "bkh"; }
  function motionOK() {
    /* Brandon's Mac has Reduce Motion ON: never gate his own pages on it.
       Client faces (bkh, aurian) and any page marked data-k-audience="client" honour it. */
    var client = CLIENT.indexOf(brand()) > -1 || H.getAttribute("data-k-audience") === "client";
    return !(client && reduced.matches);
  }
  function applyMotion() { H.setAttribute("data-k-motion", motionOK() ? "on" : "off"); }
  K.motionOK = motionOK;
  K.setBrand = function (b) {
    H.setAttribute("data-brand", b); applyMotion();
    try { localStorage.setItem("k-brand-demo", b); } catch (e) {}
    $$(".k-seg").forEach(placePill);
    D.dispatchEvent(new CustomEvent("k:brand", { detail: b }));
  };

  /* ---------- formatting ---------- */
  var FMT = {
    money: function (n) { return "$" + Math.round(n).toLocaleString("en-AU"); },
    aud: function (n) { return "A$" + Math.round(n).toLocaleString("en-AU"); },
    int: function (n) { return Math.round(n).toLocaleString("en-AU"); },
    pct: function (n) { return Math.round(n) + "%"; },
    dec1: function (n) { return (Math.round(n * 10) / 10).toLocaleString("en-AU"); }
  };
  K.fmt = FMT;

  /* ---------- 4. animated numbers ---------- */
  var ease = function (p) { return 1 - Math.pow(1 - p, 3); };
  /* tween an element's number to a new value; lands on exact text */
  K.countTo = function (el, to, fmtName, ms) {
    var f = FMT[fmtName || el.getAttribute("data-k-fmt") || "int"] || FMT.int;
    var from = el._kv == null ? to : el._kv;
    el._kv = to;
    if (!motionOK() || from === to) { el.textContent = f(to); return; }
    var id = (el._kid = (el._kid || 0) + 1), t0 = performance.now(), d = ms || 900;
    (function step(t) {
      if (id !== el._kid) return;
      var p = Math.min(1, (t - t0) / d);
      el.textContent = f(from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(step); else el.textContent = f(to);
    })(t0);
  };
  function countIn(el) {
    var to = parseFloat(el.getAttribute("data-k-count"));
    if (isNaN(to)) return;
    var finalText = el.textContent;               /* the real value written in the HTML */
    el._kv = to;
    if (!motionOK()) return;
    var f = FMT[el.getAttribute("data-k-fmt") || "int"] || FMT.int;
    var t0 = performance.now(), d = parseInt(el.getAttribute("data-k-ms") || "1200", 10);
    el.textContent = f(0);
    (function step(t) {
      var p = Math.min(1, (t - t0) / d);
      el.textContent = f(to * ease(p));
      if (p < 1) requestAnimationFrame(step); else el.textContent = finalText;
    })(t0);
  }

  /* ---------- reveal on scroll, with a sweep so nothing is ever left blank ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; io.unobserve(el);
      show(el);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }) : null;
  function show(el) {
    if (el._kin) return; el._kin = 1;
    el.classList.add("in");
    if (el.hasAttribute("data-k-count")) countIn(el);
    $$("[data-k-count]", el).forEach(function (n) { if (!n._kin) { n._kin = 1; countIn(n); } });
    if (el.classList.contains("k-ring")) ringIn(el);
    $$(".k-ring", el).forEach(ringIn);
  }
  function watch(root) {
    $$(".k-reveal,.k-sh,.k-phones,.k-ring,[data-k-count]", root).forEach(function (el) {
      if (el._kw) return; el._kw = 1;
      if (io) io.observe(el); else show(el);
    });
  }
  function sweep() {                              /* anything at or above the fold is shown */
    var vh = innerHeight;
    $$(".k-reveal:not(.in),.k-sh:not(.in),.k-phones:not(.in)").forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 1.05) show(el);
    });
  }

  /* ---------- 1. glass tilt + sheen (mouse only; touch gets the press state) ---------- */
  function tilt(card) {
    if (card._kt) return; card._kt = 1;
    var max = parseFloat(card.getAttribute("data-k-tilt") || "7"), raf = 0, ev = null;
    card.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !motionOK()) return;
      ev = e; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var r = card.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        card.classList.add("k-live");
        card.style.setProperty("--ry", ((x - 0.5) * 2 * max).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - y) * 2 * max).toFixed(2) + "deg");
        card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
    });
    card.addEventListener("pointerleave", function () {
      card.classList.remove("k-live");
      card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
    });
  }

  /* ---------- 2. collapsible cards: animated <details>, one-open groups, auto-fold ---------- */
  function fold(det) {
    if (det._kf) return; det._kf = 1;
    var sum = $("summary", det), body = $(".k-fold-body", det);
    if (!sum || !body) return;
    sum.addEventListener("click", function (e) {
      e.preventDefault();
      det.open ? K.close(det) : K.open(det);
    });
  }
  function animH(body, from, to, done) {
    if (!motionOK() || !body.animate) { done && done(); return; }
    body.style.overflow = "hidden";
    var a = body.animate([{ height: from + "px", opacity: from ? 1 : 0 }, { height: to + "px", opacity: to ? 1 : 0 }],
      { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" });
    a.onfinish = function () { body.style.overflow = ""; done && done(); };
  }
  K.open = function (det) {
    var grp = det.closest("[data-k-one]");
    if (grp) $$(":scope > .k-fold[open], :scope > * > .k-fold[open]", grp).forEach(function (o) { if (o !== det) K.close(o); });
    det.open = true;
    var body = $(".k-fold-body", det); if (body) animH(body, 0, body.scrollHeight);
    watch(det);
  };
  K.close = function (det) {
    var body = $(".k-fold-body", det);
    if (!body) { det.open = false; return; }
    animH(body, body.scrollHeight, 0, function () { det.open = false; });
  };
  /* fold a card after a pick or a note, with a 9 second undo */
  K.done = function (det, label) {
    det.classList.add("k-done"); K.close(det);
    K.toast("✅ " + (label || "Saved"), function () { det.classList.remove("k-done"); K.open(det); });
  };

  /* ---------- toast with undo ---------- */
  var toastEl, toastT;
  K.toast = function (msg, undo) {
    if (!toastEl) {
      toastEl = D.createElement("div"); toastEl.className = "k-toast"; toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite"); D.body.appendChild(toastEl);
    }
    toastEl.innerHTML = ""; var s = D.createElement("span"); s.textContent = msg; toastEl.appendChild(s);
    if (undo) {
      var b = D.createElement("button"); b.type = "button"; b.textContent = "↩️ Undo";
      b.onclick = function () { toastEl.classList.remove("show"); undo(); }; toastEl.appendChild(b);
    }
    toastEl.classList.add("show"); clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove("show"); }, undo ? 9000 : 2600);
  };

  /* ---------- copy ---------- */
  K.copy = function (text, msg) {
    var ok = function () { K.toast(msg || "📋 Copied"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
    function fallback() {
      var t = D.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      D.body.appendChild(t); t.select(); try { D.execCommand("copy"); ok(); } catch (e) { K.toast("Press and hold to copy"); } t.remove();
    }
  };

  /* ---------- 3. pop-up panel: fixed size, page locked, own scroll, swipe down to close ---------- */
  var lockY = 0;
  function lock(on) {
    if (on) { lockY = scrollY; H.classList.add("k-locked"); D.body.style.position = "fixed"; D.body.style.top = -lockY + "px"; D.body.style.width = "100%"; }
    else { H.classList.remove("k-locked"); D.body.style.position = ""; D.body.style.top = ""; D.body.style.width = ""; scrollTo(0, lockY); }
  }
  function isPhone() { return innerWidth < 760; }
  K.sheet = function (dlg) {
    if (typeof dlg === "string") dlg = D.getElementById(dlg);
    if (!dlg || dlg.open) return;
    var card = $(".k-sheet-card", dlg);
    lock(true);
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    if (card && card.animate && motionOK()) {
      var base = isPhone() ? "" : "translate(-50%,-50%) ";
      card.animate(isPhone()
        ? [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }]
        : [{ transform: base + "translateY(28px) scale(.97)", opacity: 0 }, { transform: base + "translateY(0) scale(1)", opacity: 1 }],
        { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" });
    }
    pager(dlg);
  };
  K.unsheet = function (dlg) {
    if (!dlg || !dlg.open) return;
    var card = $(".k-sheet-card", dlg);
    var end = function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); if (card) card.style.transform = ""; lock(false); };
    if (card && card.animate && motionOK()) {
      var cur = getComputedStyle(card).transform; if (cur === "none") cur = "";
      var a = card.animate(isPhone()
        ? [{ transform: cur || "translateY(0)" }, { transform: "translateY(100%)" }]
        : [{ opacity: 1 }, { opacity: 0, transform: "translate(-50%,-50%) translateY(20px) scale(.97)" }],
        { duration: 700, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
      a.onfinish = function () { end(); a.cancel(); };
    } else end();
  };
  function sheetWire(dlg) {
    if (dlg._ks) return; dlg._ks = 1;
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); K.unsheet(dlg); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) K.unsheet(dlg); });
    var head = $(".k-sheet-head", dlg), card = $(".k-sheet-card", dlg);
    if (!head || !card) return;
    var y0 = null, dy = 0, t0 = 0;
    head.addEventListener("pointerdown", function (e) {
      if (!isPhone() || e.target.closest("button")) return;
      y0 = e.clientY; dy = 0; t0 = performance.now(); head.setPointerCapture(e.pointerId); card.style.transition = "none";
    });
    head.addEventListener("pointermove", function (e) {
      if (y0 == null) return; dy = Math.max(0, e.clientY - y0); card.style.transform = "translateY(" + dy + "px)";
    });
    var up = function () {
      if (y0 == null) return; y0 = null;
      var v = dy / Math.max(1, performance.now() - t0);
      card.style.transition = "transform 700ms cubic-bezier(.22,1,.36,1)";
      if (dy > 120 || v > 0.6) { K.unsheet(dlg); }
      else { card.style.transform = "translateY(0)"; setTimeout(function () { card.style.transition = ""; card.style.transform = ""; }, 720); }
    };
    head.addEventListener("pointerup", up); head.addEventListener("pointercancel", up);
  }
  /* pager: native scroll snap follows the finger; arrows and dots added here */
  function pager(root) {
    $$(".k-pager", root).forEach(function (pg) {
      if (pg._kp) return; pg._kp = 1;
      var nav = pg.parentElement.querySelector(".k-pager-nav");
      var items = pg.children, dots = nav ? $(".k-dots", nav) : null;
      if (dots && !dots.children.length) for (var i = 0; i < items.length; i++) dots.appendChild(D.createElement("i"));
      var cur = function () { return Math.round(pg.scrollLeft / Math.max(1, pg.clientWidth)); };
      var mark = function () { var c = cur(); if (dots) $$("i", dots).forEach(function (d, j) { d.classList.toggle("on", j === c); });
        if (nav) { var p = $("[data-k-prev]", nav), n = $("[data-k-next]", nav); if (p) p.disabled = c <= 0; if (n) n.disabled = c >= items.length - 1; } };
      var go = function (d) { pg.scrollTo({ left: (cur() + d) * pg.clientWidth, behavior: motionOK() ? "smooth" : "auto" }); };
      if (nav) { var p = $("[data-k-prev]", nav), n = $("[data-k-next]", nav); if (p) p.onclick = function () { go(-1); }; if (n) n.onclick = function () { go(1); }; }
      pg.addEventListener("scroll", function () { requestAnimationFrame(mark); }, { passive: true });
      pg.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); });
      mark();
    });
  }

  /* ---------- 6. segmented control: sliding pill ---------- */
  function placePill(seg) {
    var pill = $(".k-seg-pill", seg), on = $("input:checked", seg);
    if (!pill || !on) return;
    var lab = on.closest("label");
    seg.style.setProperty("--x", (lab.offsetLeft) + "px");
    seg.style.setProperty("--w", lab.offsetWidth + "px");
    seg.classList.add("k-ready");
    /* if the row scrolls sideways on a small phone, keep the chosen one in view */
    var L = lab.offsetLeft, R = L + lab.offsetWidth, vL = seg.scrollLeft, vR = vL + seg.clientWidth;
    if (L < vL) seg.scrollLeft = Math.max(0, L - 12); else if (R > vR) seg.scrollLeft = R - seg.clientWidth + 12;
  }
  function seg(s) {
    if (s._kg) return; s._kg = 1;
    if (!$(".k-seg-pill", s)) { var p = D.createElement("i"); p.className = "k-seg-pill"; p.setAttribute("aria-hidden", "true"); s.prepend(p); }
    s.addEventListener("change", function () { placePill(s); });
    placePill(s);
  }

  /* ---------- 7. progress ring ---------- */
  function ringIn(r) {
    if (r._kr) return; r._kr = 1;
    var v = parseFloat(r.getAttribute("data-k-ring")) || 0;
    if (!motionOK()) { r.style.setProperty("--v", v); return; }
    r.style.setProperty("--v", 0);
    requestAnimationFrame(function () { requestAnimationFrame(function () { r.style.setProperty("--v", v); }); });
  }
  K.ring = function (r, v) { r.setAttribute("data-k-ring", v); r.style.setProperty("--v", v); var b = $("[data-k-count]", r); if (b) K.countTo(b, v, "pct", 2200); };

  /* ---------- 5. quote builder: one calc function, everything else is wired ---------- */
  /* K.quote(rootEl, function calc(state){ return {total, sub, lines:[], message} })
     state = every named input in root (range = number, radio = value, checkbox = bool)
           + every [data-k-stepper] (number) + every [data-k-pick-group] (chosen key). */
  K.quote = function (root, calc) {
    if (typeof root === "string") root = D.querySelector(root);
    if (!root) return;
    var key = root.id || "quote";
    function state() {
      var s = {};
      $$("input[name]", root).forEach(function (i) {
        if (i.type === "radio") { if (i.checked) s[i.name] = i.value; }
        else if (i.type === "checkbox") s[i.name] = i.checked;
        else if (i.type === "range" || i.type === "number") s[i.name] = parseFloat(i.value);
        else s[i.name] = i.value;
      });
      $$("[data-k-stepper]", root).forEach(function (st) { s[st.getAttribute("data-k-stepper")] = parseInt($("output", st).value || $("output", st).textContent, 10) || 0; });
      $$("[data-k-pick-group]", root).forEach(function (g) {
        var on = $('[aria-pressed="true"]', g); s[g.getAttribute("data-k-pick-group")] = on ? on.getAttribute("data-k-pick") : null;
      });
      return s;
    }
    function render() {
      $$('input[type="range"]', root).forEach(rangeFill);
      var r = calc(state()) || {};
      /* targets: inside the quote root, or anywhere with data-k-for="<root id>" */
      var mine = function (sel) { return $$(sel).filter(function (el) { var f = el.getAttribute("data-k-for"); return f ? f === key : root.contains(el); }); };
      mine("[data-k-total]").forEach(function (el) { K.countTo(el, r.total || 0, el.getAttribute("data-k-fmt") || "money"); });
      mine("[data-k-sub]").forEach(function (el) { el.textContent = r.sub || ""; });
      mine("[data-k-message]").forEach(function (el) { el.textContent = r.message || ""; el.dataset.text = r.message || ""; });
      K.quotes[key] = r;
    }
    root.setAttribute("data-k-quote", key);
    root.addEventListener("input", render);
    root.addEventListener("change", render);
    $$("[data-k-pick-group]", root).forEach(function (g) {
      $$("[data-k-pick]", g).forEach(function (b) {
        b.addEventListener("click", function () {
          var multi = g.hasAttribute("data-k-multi"), on = b.getAttribute("aria-pressed") === "true";
          if (!multi) $$("[data-k-pick]", g).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", multi ? String(!on) : "true"); render();
        });
      });
    });
    $$("[data-k-stepper]", root).forEach(function (st) {
      var out = $("output", st), min = parseInt(st.getAttribute("data-min") || "0", 10), max = parseInt(st.getAttribute("data-max") || "20", 10);
      var row = st.closest(".k-step-row");
      var set = function (v) { v = Math.max(min, Math.min(max, v)); out.value = v; out.textContent = v;
        $$("button", st).forEach(function (b) { var d = parseInt(b.getAttribute("data-d"), 10); b.disabled = d < 0 ? v <= min : v >= max; });
        if (row) row.classList.toggle("on", v > 0); };
      set(parseInt(out.textContent, 10) || 0);
      $$("button[data-d]", st).forEach(function (b) { b.addEventListener("click", function () { set((parseInt(out.textContent, 10) || 0) + parseInt(b.getAttribute("data-d"), 10)); render(); }); });
    });
    render();
    return { render: render, state: state };
  };
  function rangeFill(i) {
    var min = parseFloat(i.min || 0), max = parseFloat(i.max || 100), v = parseFloat(i.value);
    i.style.setProperty("--p", ((v - min) / (max - min) * 100) + "%");
    var out = i.closest(".k-range") && $(".k-range-top output", i.closest(".k-range"));
    if (out) out.textContent = i.getAttribute("data-k-show") ? i.getAttribute("data-k-show").split("|")[Math.round(v - min)] || v : v;
  }

  /* ---------- 8. teleprompter ---------- */
  /* <button data-k-prompter="#script-id">  script = any element holding [data-k-kind] beats,
     each beat's lines in <p> (one line per <p>). Kinds: hook · cam · vo · cta */
  var KIND = { hook: "🎣 Hook", cam: "🎥 On camera", vo: "🎙️ Voice over, cover with b-roll", cta: "👉 Call to action" };
  K.prompter = function (src) {
    if (typeof src === "string") src = D.querySelector(src);
    if (!src) return;
    var tp = D.createElement("div"); tp.className = "k-tp"; tp.setAttribute("role", "dialog"); tp.setAttribute("aria-modal", "true"); tp.setAttribute("aria-label", "Teleprompter");
    var size = 44, speed = 40, playing = false, last = 0, raf = 0, wake = null;
    try { size = parseInt(localStorage.getItem("k-tp-size") || "44", 10); speed = parseInt(localStorage.getItem("k-tp-speed") || "40", 10); } catch (e) {}
    var beats = $$("[data-k-kind]", src);
    var html = beats.map(function (b, i) {
      var lines = $$("p", b).map(function (p) { return '<span class="k-tp-line">' + esc(p.textContent) + "</span>"; }).join("");
      var label = b.getAttribute("data-k-label") || KIND[b.getAttribute("data-k-kind")] || "";
      return '<div class="k-tp-block" data-i="' + i + '"><span class="k-tp-kind">' + esc(label) + "</span>" + lines + "</div>";
    }).join("");
    var jumps = beats.map(function (b, i) { return '<button type="button" data-jump="' + i + '">' + esc((b.getAttribute("data-k-label") || KIND[b.getAttribute("data-k-kind")] || "Part").split(",")[0]) + "</button>"; }).join("");
    tp.innerHTML =
      '<div class="k-tp-top"><button type="button" data-a="close" aria-label="Close teleprompter">✕ Close</button><span class="k-tp-sp"></span>' +
      '<button type="button" data-a="smaller" aria-label="Smaller text">A−</button><button type="button" data-a="bigger" aria-label="Bigger text">A+</button>' +
      '<button type="button" data-a="mirror" aria-pressed="false">🪞 Mirror</button></div>' +
      '<div class="k-tp-mid"><div class="k-tp-scroll" tabindex="0"><div class="k-tp-text">' + html + '</div></div><div class="k-tp-band" aria-hidden="true"></div></div>' +
      '<div class="k-tp-bot"><div class="k-tp-jumps"><button type="button" data-a="top" aria-label="Back to the start">⏮ Start</button>' + jumps + '</div><div class="k-tp-ctrl"><button type="button" class="k-tp-play" data-a="play">▶ Play</button>' +
      '<label>🐢<input type="range" min="10" max="120" value="' + speed + '" aria-label="Scroll speed">🐇</label></div></div>' +
      '<div class="k-tp-count" hidden></div>';
    D.body.appendChild(tp); lock(true);
    var sc = $(".k-tp-scroll", tp), txt = $(".k-tp-text", tp), play = $('[data-a="play"]', tp), cnt = $(".k-tp-count", tp), rng = $('input[type="range"]', tp);
    var mid = $(".k-tp-mid", tp), pad = 0;
    /* the reading band sits 30% down the text area; the first line starts right under it */
    var measure = function () { pad = Math.round(mid.clientHeight * 0.3); tp.style.setProperty("--tp-pad", pad + "px"); };
    var setSize = function (s) { size = Math.max(26, Math.min(84, s)); tp.style.setProperty("--tp-size", size + "px"); try { localStorage.setItem("k-tp-size", size); } catch (e) {} if (lines) hi(); };
    var lines = null;
    setSize(size); measure();
    addEventListener("resize", measure);
    lines = $$(".k-tp-line", tp);
    var toStart = function (smooth) { if (lines[0]) sc.scrollTo({ top: lines[0].offsetTop - pad, behavior: smooth ? "smooth" : "auto" }); };
    toStart(false);
    function hi() { var mark = mid.getBoundingClientRect().top + pad + size * 0.66, best = null, bd = 1e9;
      lines.forEach(function (l) { var r = l.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mark); if (d < bd) { bd = d; best = l; } });
      lines.forEach(function (l) { l.classList.toggle("on", l === best); }); }
    function tick(t) { raf = requestAnimationFrame(tick); if (!playing) { last = t; return; } var dt = Math.min(64, t - (last || t)); last = t;
      sc.scrollTop += speed * dt / 1000 * (size / 44); hi();
      if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2) setPlay(false); }
    function setPlay(on) {
      playing = on; play.textContent = on ? "⏸ Pause" : "▶ Play";
      if (on && "wakeLock" in navigator) navigator.wakeLock.request("screen").then(function (w) { wake = w; }, function () {});
      if (!on && wake) { try { wake.release(); } catch (e) {} wake = null; }
    }
    var counted = false;
    function start() {
      if (playing) { setPlay(false); return; }
      if (counted) { setPlay(true); return; }
      counted = true; var n = 3; cnt.hidden = false; cnt.textContent = n;
      var iv = setInterval(function () { n--; if (n <= 0) { clearInterval(iv); cnt.hidden = true; setPlay(true); } else cnt.textContent = n; }, 1000);
    }
    function close() { setPlay(false); cancelAnimationFrame(raf); D.removeEventListener("keydown", key); removeEventListener("resize", measure); tp.remove(); lock(false); }
    function key(e) {
      if (e.key === "Escape") close();
      else if (e.key === " ") { e.preventDefault(); start(); }
      else if (e.key === "ArrowUp") { rng.value = speed = Math.min(120, speed + 5); }
      else if (e.key === "ArrowDown") { rng.value = speed = Math.max(10, speed - 5); }
    }
    D.addEventListener("keydown", key);
    tp.addEventListener("click", function (e) {
      var a = e.target.closest("[data-a]"), j = e.target.closest("[data-jump]");
      if (j) { setPlay(false); var blk = $('.k-tp-block[data-i="' + j.getAttribute("data-jump") + '"]', tp);
        var first = $(".k-tp-line", blk) || blk;
        sc.scrollTo({ top: first.offsetTop - pad, behavior: "smooth" }); setTimeout(hi, 900); return; }
      if (!a) { if (e.target.closest(".k-tp-scroll")) start(); return; }
      var w = a.getAttribute("data-a");
      if (w === "close") close();
      if (w === "play") start();
      if (w === "bigger") setSize(size + 6);
      if (w === "smaller") setSize(size - 6);
      if (w === "top") { setPlay(false); toStart(true); setTimeout(hi, 900); }
      if (w === "mirror") { var on = !tp.classList.contains("k-mirror"); tp.classList.toggle("k-mirror", on); a.setAttribute("aria-pressed", String(on)); }
    });
    rng.addEventListener("input", function () { speed = parseInt(rng.value, 10); try { localStorage.setItem("k-tp-speed", speed); } catch (e) {} });
    sc.addEventListener("scroll", function () { if (!playing) requestAnimationFrame(hi); }, { passive: true });
    raf = requestAnimationFrame(tick); hi(); $('[data-a="close"]', tp).focus();
    return { close: close };
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- 9. sticky action bar ---------- */
  function bar(b) {
    if (b._kb) return; b._kb = 1;
    var after = $(b.getAttribute("data-k-bar") || "[data-k-bar-after]"), hide = $$("[data-k-bar-hide]");
    var past = !after, hidden = false;
    var upd = function () { b.classList.toggle("show", past && !hidden); };
    if (!("IntersectionObserver" in window)) { b.classList.add("show"); return; }
    if (after) new IntersectionObserver(function (es) { es.forEach(function (e) { past = !e.isIntersecting && e.boundingClientRect.top < 0; upd(); }); }).observe(after);
    if (hide.length) new IntersectionObserver(function (es) { hidden = es.some(function (e) { return e.isIntersecting; }); upd(); }, { threshold: 0.2 }).observe(hide[0]);
    upd();
  }

  /* ---------- phone fan: tap one to bring it forward; videos play near the screen ---------- */
  function phones(f) {
    if (f._kph) return; f._kph = 1;
    $$(".k-phone", f).forEach(function (p) {
      p.setAttribute("tabindex", "0"); p.setAttribute("role", "button");
      var go = function () { var on = p.classList.contains("k-front"); $$(".k-phone", f).forEach(function (x) { x.classList.remove("k-front"); }); if (!on) p.classList.add("k-front");
        var v = $("video", p); if (v) { v.muted = true; v.play && v.play().catch(function () {}); } };
      p.addEventListener("click", go); p.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    if ("IntersectionObserver" in window) $$("video", f).forEach(function (v) {
      v.muted = true; v.playsInline = true; v.preload = "none";
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { v.preload = "auto"; v.play && v.play().catch(function () {}); } else v.pause && v.pause(); }); }, { rootMargin: "200px" }).observe(v);
    });
  }

  /* ---------- ambient glow follows the pointer, or the scroll on a phone ---------- */
  function ambient() {
    var amb = $(".k-amb");
    if (!amb) { amb = D.createElement("div"); amb.className = "k-amb"; amb.setAttribute("aria-hidden", "true"); amb.innerHTML = "<i></i><i></i><i></i>"; D.body.prepend(amb); }
    var g = amb.children[2], raf = 0, px = innerWidth * 0.7, py = innerHeight * 0.3;
    var put = function () { raf = 0; if (!g) return; g.style.setProperty("--gx", px + "px"); g.style.setProperty("--gy", py + "px"); };
    addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(put); }, { passive: true });
    var prog = $(".k-progress");
    addEventListener("scroll", function () {
      var max = Math.max(1, D.documentElement.scrollHeight - innerHeight), p = scrollY / max;
      if (prog) prog.style.setProperty("--k-p", p.toFixed(4));
      if (matchMedia("(hover: none)").matches) { px = innerWidth * (0.3 + 0.4 * Math.sin(p * Math.PI)); py = innerHeight * (0.2 + 0.5 * p); if (!raf) raf = requestAnimationFrame(put); }
    }, { passive: true });
    put();
  }

  /* ---------- wire everything ---------- */
  K.wire = function (root) {
    root = root || D;
    $$(".k-tilt", root).forEach(tilt);
    $$("details.k-fold", root).forEach(fold);
    $$("dialog.k-sheet", root).forEach(sheetWire);
    $$(".k-seg", root).forEach(seg);
    $$(".k-phones", root).forEach(phones);
    $$("[data-k-bar]", root).forEach(bar);
    $$('.k-range input[type="range"]', root).forEach(function (i) { rangeFill(i); i.addEventListener("input", function () { rangeFill(i); }); });
    pager(root);
    watch(root);
  };
  D.addEventListener("click", function (e) {
    var o = e.target.closest("[data-k-open]"); if (o) { e.preventDefault(); K.sheet(o.getAttribute("data-k-open")); return; }
    var c = e.target.closest("[data-k-close]"); if (c) { K.unsheet(c.closest("dialog")); return; }
    var p = e.target.closest("[data-k-prompter]"); if (p) { K.prompter(p.getAttribute("data-k-prompter")); return; }
    var cp = e.target.closest("[data-k-copy]"); if (cp) { var t = D.querySelector(cp.getAttribute("data-k-copy")); if (t) K.copy(t.dataset.text || t.textContent); return; }
    var dn = e.target.closest("[data-k-done]"); if (dn) { var det = dn.closest("details"); if (det) K.done(det, dn.getAttribute("data-k-done")); }
  });

  function boot() {
    H.classList.add("k-js"); applyMotion();
    if (reduced.addEventListener) reduced.addEventListener("change", applyMotion);
    ambient(); K.wire(D);
    requestAnimationFrame(function () { requestAnimationFrame(function () { H.classList.add("k-ready"); sweep(); }); });
    addEventListener("load", sweep);
    setTimeout(sweep, 2500);                       /* belt and braces: nothing stays blank */
    addEventListener("resize", function () { $$(".k-seg").forEach(placePill); });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { $$(".k-seg").forEach(placePill); });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot); else boot();
})();
