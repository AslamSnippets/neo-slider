/*! Neo Slider v1.0.0 | MIT License | https://github.com/AslamSnippets/neo-slider */
(function (w, d) {
  "use strict";

  var D = {
      items: 1,
      gap: 24,
      breakpoints: {},
      loop: !0,
      arrows: !0,
      dots: !0,
      autoplay: !1,
      interval: 4e3,
      duration: 420
    },
    A = [],
    R = 0;

  function mod(n, m) {
    return (n % m + m) % m;
  }

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function read(el) {
    var o = {},
      ds = el.dataset,
      k,
      v,
      t;
    for (k in ds) {
      if (!(k in D)) continue;
      v = ds[k];
      t = typeof D[k];
      if (k === "breakpoints") {
        try {
          v = JSON.parse(v);
        } catch (_) {
          continue;
        }
      } else if (t === "number") {
        v = +v;
        if (isNaN(v)) v = D[k];
      } else if (t === "boolean") {
        v = !/^(false|0|no|off)$/i.test(v);
      }
      o[k] = v;
    }
    return o;
  }

  function cloneSlide(slide) {
    var c = slide.cloneNode(!0);
    c.querySelectorAll("[id]").forEach(function (e) {
      e.removeAttribute("id");
    });
    c.removeAttribute("id");
    c.classList.add("ns-c");
    c.setAttribute("aria-hidden", "true");
    c.inert = !0;
    return c;
  }

  function onResize() {
    if (R) return;
    R = requestAnimationFrame(function () {
      R = 0;
      A.forEach(function (fn) {
        fn();
      });
    });
  }

  w.addEventListener("resize", onResize, { passive: !0 });

  function N(root, opts) {
    if (!root) throw Error("NeoSlider: root required");
    if (root.__ns) return root.__ns;

    var m = { ...D, ...opts },
      loop = !!m.loop,
      bps = [],
      k,
      key,
      mx,
      i,
      v,
      tr,
      prevBtn,
      nextBtn,
      dots,
      dotCount = -1,
      oldDot,
      slides = [...root.children],
      n = slides.length,
      off = 0,
      pos = 0,
      max = 0,
      inter = 0,
      W = 0,
      items = 0,
      gap = 0,
      unit = 0,
      dur = Math.max(0, +m.duration || 0),
      drag = null,
      autoT = 0,
      clickT = 0,
      block = 0;

    for (k in m.breakpoints) {
      key = +k;
      if (key >= 0) bps.push([key, m.breakpoints[k]]);
    }
    bps.sort(function (a, b) {
      return a[0] - b[0];
    });

    /* Build once. */
    root.classList.add("neo-slider");
    root.style.setProperty("--ns-duration", dur + "ms");
    for (i = 0; i < n; i++) slides[i].classList.add("ns-i");

    mx = Math.max(1, m.items | 0);
    for (i = 0; i < bps.length; i++) mx = Math.max(mx, bps[i][1].items | 0);
    off = loop && n > 1 ? Math.min(mx, n - 1) : 0;

    v = d.createElement("div");
    v.className = "ns-v";
    tr = d.createElement("div");
    tr.className = "ns-t";

    var frag = d.createDocumentFragment();
    for (i = n - off; i < n; i++) if (i >= 0) frag.appendChild(cloneSlide(slides[i]));
    for (i = 0; i < n; i++) frag.appendChild(slides[i]);
    for (i = 0; i < off; i++) frag.appendChild(cloneSlide(slides[i]));
    tr.appendChild(frag);
    v.appendChild(tr);

    if (m.arrows) {
      v.insertAdjacentHTML(
        "beforeend",
        '<button type="button" class="ns-a ns-p" data-na="-1" aria-label="Previous">&#8249;</button>' +
          '<button type="button" class="ns-a ns-n" data-na="1" aria-label="Next">&#8250;</button>'
      );
      prevBtn = v.children[1];
      nextBtn = v.children[2];
    }
    if (m.dots) {
      dots = d.createElement("div");
      dots.className = "ns-d";
      root.appendChild(dots);
    }
    root.insertBefore(v, root.firstChild);

    const active = () => (n ? (loop ? mod(pos, n) : clamp(pos, 0, max)) : 0);

    const sync = () => {
      var show = inter,
        count = show ? (loop ? n : max + 1) : 0,
        a = active();
      if (prevBtn) {
        prevBtn.hidden = nextBtn.hidden = !show;
        prevBtn.disabled = !loop && a <= 0;
        nextBtn.disabled = !loop && a >= max;
      }
      if (dots) {
        if (dotCount !== count) {
          dotCount = count;
          dots.innerHTML = '<button type="button" class="ns-b" aria-label="Slide"></button>'.repeat(count);
          dots.hidden = !count;
          if (count) oldDot = dots.firstChild;
        }
        if (count) {
          if (oldDot) oldDot.classList.remove("on");
          oldDot = dots.children[a];
          oldDot.classList.add("on");
        }
      }
    };

    const render = (anim) => {
      root.classList.toggle("ns-k", !anim);
      tr.style.transform =
        "translate3d(" + (inter ? -((pos + (loop ? off : 0)) * unit) : 0) + "px,0,0)";
      if (!anim) {
        void tr.offsetWidth;
        root.classList.remove("ns-k");
      }
    };

    const autoSync = () => {
      clearTimeout(autoT);
      if (m.autoplay && inter && !(drag && drag.a)) {
        autoT = setTimeout(
          function () {
            if (loop) step(1);
            else jump(pos >= max ? 0 : pos + 1);
          },
          Math.max(250, +m.interval || 4e3)
        );
      }
    };

    const run = (target) => {
      pos = target;
      root.classList.remove("ns-g");
      render(dur > 0);
      sync();
      autoSync();
    };

    const step = (dir) => {
      var c, t;
      if (!inter || !n) return;
      if (loop) {
        c = mod(pos, n);
        if (pos !== c) {
          pos = c;
          render(0);
        }
        run(c + dir);
      } else {
        t = clamp(pos + dir, 0, max);
        if (t === pos) autoSync();
        else run(t);
      }
    };

    const jump = (index) => {
      index = +index;
      if (!inter || !n || isNaN(index)) return;
      if (loop) {
        index = mod(index, n);
        if (index === active()) {
          if (pos !== index) {
            pos = index;
            render(0);
            sync();
          }
          autoSync();
          return;
        }
        if (pos !== active()) {
          pos = active();
          render(0);
        }
      } else {
        index = clamp(index, 0, max);
        if (index === pos) {
          autoSync();
          return;
        }
      }
      run(index);
    };

    const curX = () => {
      var t = getComputedStyle(tr).transform;
      return t === "none" ? 0 : new DOMMatrixReadOnly(t).m41;
    };

    const pointerUp = (e, cancel) => {
      var g = drag;
      if (!g || e.pointerId !== g.i) return;
      drag = null;
      if (!g.a) return;
      root.classList.remove("ns-g");
      if (g.m) {
        block = 1;
        clearTimeout(clickT);
        clickT = setTimeout(function () {
          block = 0;
        }, 80);
      }
      var base = -g.b / unit,
        raw = -curX() / unit,
        dd = raw - base,
        th = Math.min(0.2, Math.max(0.1, 48 / unit)),
        u;
      if (cancel || Math.abs(dd) <= th) u = Math.round(base);
      else if (dd > 0) u = dd >= 1 ? Math.round(raw) : Math.ceil(raw);
      else u = -dd >= 1 ? Math.round(raw) : Math.floor(raw);
      if (loop) run(clamp(u, 0, n + 2 * off - 1) - off);
      else run(clamp(u, 0, max));
    };

    const layout = (force) => {
      var width = v.clientWidth,
        c = { ...m },
        i,
        it,
        gp,
        stp,
        mx2,
        isInter;
      if (!width) return;
      for (i = 0; i < bps.length; i++) if (innerWidth >= bps[i][0]) c = { ...c, ...bps[i][1] };
      it = Math.max(1, Math.floor(+c.items) || 1);
      if (n) it = Math.min(it, n);
      gp = Math.max(0, +c.gap || 0);
      if (width === W && it === items && gp === gap && !force) return;
      W = width;
      items = it;
      gap = gp;
      root.style.setProperty("--ns-items", it);
      root.style.setProperty("--ns-gap", gp + "px");
      stp = (width + gp) / it;
      mx2 = loop ? Math.max(0, n - 1) : Math.max(0, n - it);
      isInter = n > it;
      if (stp === unit && mx2 === max && isInter === inter && !force) return;
      unit = stp;
      max = mx2;
      inter = isInter;
      pos = loop ? (n ? mod(pos, n) : 0) : clamp(pos, 0, max);
      drag = null;
      root.classList.remove("ns-g");
      root.classList.toggle("ns-z", !inter);
      sync();
      render(0);
      autoSync();
    };

    /* Events. */
    root.addEventListener(
      "click",
      function (e) {
        var b, ds;
        if (block) {
          e.preventDefault();
          e.stopPropagation();
          block = 0;
          clearTimeout(clickT);
          return;
        }
        b = e.target.closest ? e.target.closest("[data-na],.ns-b") : null;
        if (!b || !root.contains(b)) return;
        ds = b.dataset;
        if (ds.na != null) step(+ds.na);
        else jump([...dots.children].indexOf(b));
      },
      !0
    );

    v.onpointerdown = function (e) {
      if (drag || !inter || (e.pointerType === "mouse" && e.button)) return;
      drag = { i: e.pointerId, x: e.clientX, y: e.clientY, b: 0, a: 0, m: 0 };
      try {
        v.setPointerCapture(e.pointerId);
      } catch (_) {}
    };

    v.onpointermove = function (e) {
      var g = drag,
        dx,
        dy,
        x,
        lo;
      if (!g || e.pointerId !== g.i) return;
      dx = e.clientX - g.x;
      dy = e.clientY - g.y;
      if (!g.a) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          drag = null;
          return;
        }
        g.a = 1;
        g.b = curX();
        root.classList.add("ns-g");
        tr.style.transform = "translate3d(" + g.b + "px,0,0)";
        autoSync();
      }
      g.m = 1;
      x = g.b + dx;
      if (!loop) {
        lo = -max * unit;
        if (x > 0) x *= 0.35;
        else if (x < lo) x = lo + (x - lo) * 0.35;
      }
      tr.style.transform = "translate3d(" + x + "px,0,0)";
      if (e.cancelable) e.preventDefault();
    };

    v.onpointerup = function (e) {
      pointerUp(e, 0);
    };
    v.onpointercancel = function (e) {
      pointerUp(e, 1);
    };
    v.ondragstart = function (e) {
      if (drag) e.preventDefault();
    };

    root.__ns = {
      next: () => step(1),
      prev: () => step(-1),
      goTo: jump
    };
    A.push(layout);
    layout(1);
    return root.__ns;
  }

  N.version = "1.0.0";
  N.defaults = D;
  N.configure = (o) => {
    Object.assign(D, o);
    return N;
  };
  N.getInstance = (el) => (el && el.__ns) || null;
  N.autoInit = function (scope) {
    var out = [];
    (scope || d).querySelectorAll("[data-neo-slider]").forEach(function (el) {
      if (!el.__ns) out.push(new N(el, read(el)));
    });
    return out;
  };

  w.NeoSlider = N;

  if (d.readyState === "loading") {
    d.addEventListener("DOMContentLoaded", function () {
      N.autoInit();
    });
  } else {
    N.autoInit();
  }
})(window, document);
