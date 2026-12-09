/* Design OS kit PARTS behaviour (job 3036). Wires parts.css. Small, no dependencies, safe to load twice. */
(function () {
  "use strict";
  if (window.P && window.P._v) return;
  var P = window.P = { _v: 2 };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ONE ACCORDION. Markup: any scope with data-k-acc; inside it  button.k-acc-q[aria-expanded] + the next .k-acc-a[hidden].
     data-k-acc scope = ONE open at a time across everything inside it (so across all three price cards). Also works on the older
     Royal markup: button.what + p.say. */
  function qa(btn) {
    var a = btn.nextElementSibling;
    while (a && !(a.classList.contains("k-acc-a") || a.classList.contains("say"))) a = a.nextElementSibling;
    return a;
  }
  function setOpen(btn, on) {
    var a = qa(btn); if (!a) return;
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) a.removeAttribute("hidden"); else a.setAttribute("hidden", "");
  }
  P.acc = function (scope) {
    if (scope._pa) return; scope._pa = 1;
    scope.addEventListener("click", function (e) {
      var btn = e.target.closest(".k-acc-q, .what"); if (!btn || !scope.contains(btn)) return;
      var willOpen = btn.getAttribute("aria-expanded") !== "true";
      $$(".k-acc-q[aria-expanded='true'], .what[aria-expanded='true']", scope).forEach(function (o) { if (o !== btn) setOpen(o, false); });
      setOpen(btn, willOpen);
    });
    $$(".k-acc-q, .what", scope).forEach(function (b, i, all) {            /* start with at most one open */
      if (b.getAttribute("aria-expanded") === "true" && all.some(function (o, j) { return j < i && o.getAttribute("aria-expanded") === "true"; })) setOpen(b, false);
    });
  };

  /* CAROUSEL. Markup: .k-car > .k-car-track > slides. Dots and arrows are made here. Swipe is native (scroll-snap). */
  P.car = function (car) {
    if (car._pc) return; car._pc = 1;
    var tr = $(".k-car-track", car); if (!tr) return;
    var slides = Array.prototype.slice.call(tr.children);
    if (slides.length < 2) return;
    var dots = document.createElement("div"); dots.className = "k-car-dots";
    slides.forEach(function (s, i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Go to " + (i + 1) + " of " + slides.length);
      b.onclick = function () { go(i); }; dots.appendChild(b);
    });
    car.appendChild(dots);
    [-1, 1].forEach(function (d) {
      var b = document.createElement("button"); b.type = "button"; b.className = "k-car-btn"; b.dataset.dir = d;
      b.setAttribute("aria-label", d < 0 ? "Previous" : "Next"); b.textContent = d < 0 ? "‹" : "›";
      b.onclick = function () { go(cur() + d); }; car.appendChild(b);
    });
    function cur() {
      var mid = tr.scrollLeft + tr.clientWidth / 2, best = 0, bd = 1e9;
      slides.forEach(function (s, i) { var c = s.offsetLeft - tr.offsetLeft + s.offsetWidth / 2, d = Math.abs(c - mid); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i)); var s = slides[i];
      var left = s.offsetLeft - tr.offsetLeft - (tr.clientWidth - s.offsetWidth) / 2;
      var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tr.scrollTo({ left: left, behavior: calm ? "auto" : "smooth" });
    }
    function sync() {
      var c = cur(); $$("button", dots).forEach(function (b, i) { b.setAttribute("aria-current", i === c ? "true" : "false"); });
      var p = $(".k-car-btn[data-dir='-1']", car), n = $(".k-car-btn[data-dir='1']", car);
      if (p) p.disabled = tr.scrollLeft < 4; if (n) n.disabled = tr.scrollLeft + tr.clientWidth > tr.scrollWidth - 4;
    }
    var raf; tr.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
    window.addEventListener("resize", sync); sync();
    car._go = go;
  };

  /* VIDEO. Markup: .k-media > video + button.k-play. Tap the button (or the picture) = play / pause. One plays at a time. */
  /* ---- ICONS: one sprite injected once (Tabler outline paths). <svg class="k-icon"><use href="#i-name"/></svg> ---- */
  var ICONS = {
    calendar: "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z M16 3v4 M8 3v4 M4 11h16",
    desktop: "M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10z M7 20h10 M9 16v4 M15 16v4",
    mobile: "M6 5a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-14z M11 4h2 M12 17v.01",
    movie: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z M8 4v16 M16 4v16 M4 8h4 M4 16h4 M4 12h16 M16 8h4 M16 16h4",
    message: "M3 20l1.3 -3.9a9 8 0 1 1 3.4 2.9l-4.7 1 M12 12v.01 M8 12v.01 M16 12v.01",
    copy: "M9 7h9a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-9a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2z M5 15a2 2 0 0 1 -1 -1.7v-9.3a2 2 0 0 1 2 -2h9.3a2 2 0 0 1 1.7 1",
    download: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2 M7 11l5 5l5 -5 M12 4v12",
    x: "M18 6l-12 12 M6 6l12 12",
    left: "M15 6l-6 6l6 6", right: "M9 6l6 6l-6 6", down: "M6 9l6 6l6 -6",
    plus: "M12 5v14 M5 12h14", minus: "M5 12h14", check: "M5 12l5 5l10 -10",
    play: "M7 4v16l13 -8z",
    warn: "M12 9v4 M10.4 3.6l-8.1 13.5a1.9 1.9 0 0 0 1.6 2.9h16.2a1.9 1.9 0 0 0 1.6 -2.9l-8.1 -13.5a1.9 1.9 0 0 0 -3.2 0z M12 16h.01",
    photo: "M15 8h.01 M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z M3 16l5 -5c.9 -.9 2.1 -.9 3 0l5 5 M14 14l1 -1c.9 -.9 2.1 -.9 3 0l3 3",
    expand: "M4 8v-2a2 2 0 0 1 2 -2h2 M4 16v2a2 2 0 0 0 2 2h2 M16 4h2a2 2 0 0 1 2 2v2 M16 20h2a2 2 0 0 0 2 -2v-2",
    mail: "M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z M3 7l9 6l9 -6",
    phone: "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2",
    star: "M12 17.75l-6.2 3.26l1.18 -6.9l-5 -4.88l6.93 -1l3.09 -6.28l3.09 6.28l6.93 1l-5 4.88l1.18 6.9z",
    layers: "M12 4l-8 4l8 4l8 -4l-8 -4 M4 12l8 4l8 -4 M4 16l8 4l8 -4",
    sun: "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0 -8 M3 12h1 M12 3v1 M20 12h1 M12 20v1 M5.6 5.6l.7 .7 M18.4 5.6l-.7 .7 M17.7 17.7l.7 .7 M6.3 17.7l-.7 .7"
  };
  P.icons = function () {
    if (document.getElementById("k-sprite")) return;
    var h = '<svg id="k-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">';
    Object.keys(ICONS).forEach(function (k) { h += '<symbol id="i-' + k + '" viewBox="0 0 24 24"><path d="' + ICONS[k] + '"/></symbol>'; });
    var d = document.createElement("div"); d.innerHTML = h + "</svg>"; (document.body || document.documentElement).insertBefore(d.firstChild, (document.body || document.documentElement).firstChild);
  };
  P.icon = function (name, cls) { return '<svg class="k-icon ' + (cls || "") + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; };

  /* ---- HONEST STILL: a clip that cannot play loses its play button and says "still picture". Never a dead button. ---- */
  function goStill(m, v) {
    if (m.classList.contains("k-still")) return;
    m.classList.add("k-still"); m.classList.remove("k-playing");
    var b = $(".k-play", m); if (b) b.hidden = true;
    if (v) { v.controls = false; v.removeAttribute("autoplay"); }
    if (!$(".k-still-note", m)) { var n = document.createElement("span"); n.className = "k-still-note"; n.textContent = "Still picture. The clip is not available here."; m.appendChild(n); }
    var ev = new CustomEvent("k-still", { bubbles: true }); m.dispatchEvent(ev);
  }
  P.still = goStill;

  /* ---- VIDEO: ONE handler per play button (this one). A page must never add its own play() handler to a .k-play. ---- */
  P.vid = function (m) {
    if (m._pv) return; m._pv = 1;
    var v = $("video", m), b = $(".k-play", m);
    if (!v) return;
    v.addEventListener("error", function () { goStill(m, v); });
    var src = v.getAttribute("src") || v.dataset.src;
    if (!src && !$("source", v)) { goStill(m, v); return; }
    if (!b) return;
    /* defence against a second handler that already called play() in this same tap: never flip it straight back to paused */
    var rawPlay = v.play; v.play = function () { v.__kvT = (window.performance || Date).now(); return rawPlay.apply(v, arguments); };
    function load() { if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src; }
    function toggle() {
      if (v.paused) {
        $$(".k-media video").forEach(function (o) { if (o !== v) o.pause(); });
        load(); var pr = v.play(); if (pr && pr.catch) pr.catch(function () { goStill(m, v); });
      } else if (((window.performance || Date).now() - (v.__kvT || 0)) > 150) v.pause();
    }
    b.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
    v.addEventListener("click", toggle);
    v.addEventListener("play", function () { m.classList.add("k-playing"); v.controls = true; });
    v.addEventListener("pause", function () { m.classList.remove("k-playing"); v.controls = false; });
    v.addEventListener("ended", function () { m.classList.remove("k-playing"); v.controls = false; });
  };

  /* ---- LIVE SCREEN: <video data-k-live muted loop playsinline poster=..> plays only while on screen; Reduce Motion or a failed load = honest still ---- */
  P.live = function (v) {
    if (v._pl) return; v._pl = 1;
    var m = v.closest(".k-media") || v.parentElement;
    v.muted = true; v.setAttribute("playsinline", ""); v.loop = true;
    v.addEventListener("error", function () { var img = v.getAttribute("poster"); goStill(m, v); if (img && m && !$("img.k-fallback", m)) { var i = new Image(); i.className = "k-fallback"; i.src = img; i.alt = v.getAttribute("aria-label") || ""; i.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover"; m.insertBefore(i, v); v.style.display = "none"; } });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { v.removeAttribute("autoplay"); return; }
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src; var r = v.play(); if (r && r.catch) r.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 }).observe(v);
  };

  /* ---- VIEWER: [data-k-view] buttons open one shared fullscreen dialog. data-src=picture, data-film=clip (real controls). ---- */
  var VIEW = null;
  function viewMake() {
    if (VIEW) return VIEW;
    var d = document.createElement("dialog"); d.className = "k-view"; d.setAttribute("aria-label", "Viewer");
    d.innerHTML = '<div class="k-view-in"><button type="button" class="k-view-x" aria-label="Close">' + P.icon("x") + '</button>' +
      '<button type="button" class="k-view-p" aria-label="Previous">' + P.icon("left") + '</button><button type="button" class="k-view-n" aria-label="Next">' + P.icon("right") + '</button>' +
      '<div class="k-view-stage"></div><div class="k-view-bar"><div class="k-view-t"></div><p class="k-view-note"></p></div></div>';
    document.body.appendChild(d);
    VIEW = { d: d, stage: $(".k-view-stage", d), t: $(".k-view-t", d), note: $(".k-view-note", d), p: $(".k-view-p", d), n: $(".k-view-n", d), list: [], i: 0, from: null };
    function shut() { var v = $("video", VIEW.stage); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } VIEW.stage.innerHTML = ""; if (d.open) d.close(); if (VIEW.from && VIEW.from.focus) VIEW.from.focus(); }
    $(".k-view-x", d).addEventListener("click", shut);
    d.addEventListener("click", function (e) { if (e.target === d || e.target.classList.contains("k-view-in") || e.target.classList.contains("k-view-stage")) shut(); });
    d.addEventListener("cancel", function (e) { e.preventDefault(); shut(); });
    VIEW.p.addEventListener("click", function () { viewShow(VIEW.i - 1); });
    VIEW.n.addEventListener("click", function () { viewShow(VIEW.i + 1); });
    d.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") viewShow(VIEW.i - 1); else if (e.key === "ArrowRight") viewShow(VIEW.i + 1); });
    var sx = null; d.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    d.addEventListener("touchend", function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) viewShow(VIEW.i + (dx < 0 ? 1 : -1)); }, { passive: true });
    return VIEW;
  }
  function viewShow(i) {
    var V = VIEW; if (!V.list.length) return;
    i = (i + V.list.length) % V.list.length; V.i = i; var el = V.list[i];
    var old = $("video", V.stage); if (old) { old.pause(); old.removeAttribute("src"); old.load(); }
    V.stage.innerHTML = ""; V.note.textContent = el.dataset.note || ""; V.t.textContent = el.dataset.t || "";
    V.p.hidden = V.n.hidden = V.list.length < 2;
    function still() { V.stage.innerHTML = ""; if (el.dataset.src) { var im = new Image(); im.src = el.dataset.src; im.alt = el.dataset.t || ""; V.stage.appendChild(im); V.note.textContent = (el.dataset.film ? "Still picture. The clip did not load. " : "") + (el.dataset.note || ""); } else V.note.textContent = "This file is not available right now."; }
    if (el.dataset.film) {
      var v = document.createElement("video"); v.controls = true; v.playsInline = true; v.loop = true; v.muted = true;
      if (el.dataset.src) v.poster = el.dataset.src;
      v.addEventListener("error", still); V.stage.appendChild(v); v.src = el.dataset.film;
      var r = v.play(); if (r && r.catch) r.catch(function () { /* blocked autoplay is fine: the controls are right there */ });
    } else still();
  }
  P.view = function (root) {
    $$("[data-k-view]", root).forEach(function (b) {
      if (b._pw) return; b._pw = 1;
      b.addEventListener("click", function () {
        var V = viewMake(); V.from = b;
        var group = b.dataset.kView || "all";
        V.list = $$("[data-k-view]").filter(function (o) { return (o.dataset.kView || "all") === group; });
        V.i = V.list.indexOf(b); if (!V.d.open) V.d.showModal(); viewShow(V.i);
      });
    });
  };

  P.init = function (root) {
    root = root || document;
    P.icons();
    $$("[data-k-acc]", root).forEach(P.acc);
    $$(".k-car", root).forEach(P.car);
    $$(".k-media", root).forEach(P.vid);
    $$("video[data-k-live]", root).forEach(P.live);
    P.view(root);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { P.init(); }); else P.init();
  window.addEventListener("load", function () { P.init(); });
})();
