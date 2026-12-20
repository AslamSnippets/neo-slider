/*! Neo Slider v1.0.0 | MIT License | https://github.com/AslamSnippets/neo-slider */
(function (root, factory) {
  root.NeoSlider = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = "1.0.0";

  var SVG_PREV =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>';
  var SVG_NEXT =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>';

  var DEFAULTS = {
    items: 1,
    gap: 24,
    breakpoints: {},
    loop: true,
    autoplay: false,
    interval: 4000,
    pauseOnHover: true,
    arrows: true,
    dots: true,
    duration: 420,
    startIndex: 0,
    label: "Carousel",
    onChange: null
  };

  var instances = new Set();
  var resizeRaf = 0;
  var resizeObserver = null;
  var pageHidden = false;
  var uid = 0;
  var motionQuery =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */

  function toNumber(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function toBool(value) {
    if (typeof value === "boolean") return value;
    if (value === null || value === undefined) return false;
    var s = String(value).toLowerCase();
    return s === "" || s === "true" || s === "1" || s === "yes" || s === "on";
  }

  function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
  }

  function mod(n, m) {
    return m ? ((n % m) + m) % m : 0;
  }

  function mergeConfig(base, extra) {
    var out = Object.assign({}, base || {});
    if (!extra || typeof extra !== "object") return out;

    Object.keys(extra).forEach(function (key) {
      if (extra[key] === undefined) return;
      if (key === "breakpoints") {
        var merged = Object.assign({}, (base && base.breakpoints) || {});
        if (extra.breakpoints && typeof extra.breakpoints === "object") {
          Object.keys(extra.breakpoints).forEach(function (bp) {
            merged[bp] = Object.assign({}, merged[bp] || {}, extra.breakpoints[bp] || {});
          });
        }
        out.breakpoints = merged;
      } else {
        out[key] = extra[key];
      }
    });

    return out;
  }

  function normalizeBreakpoints(breakpoints) {
    var list = [];
    if (!breakpoints || typeof breakpoints !== "object") return list;

    Object.keys(breakpoints).forEach(function (key) {
      var min = Number(key);
      var value = breakpoints[key];
      if (isFinite(min) && min >= 0 && value && typeof value === "object") {
        list.push([min, value]);
      }
    });

    return list.sort(function (a, b) {
      return a[0] - b[0];
    });
  }

  function readData(el) {
    var d = el.dataset || {};
    var cfg = {};

    if ("items" in d) cfg.items = toNumber(d.items, 1);
    if ("gap" in d) cfg.gap = toNumber(d.gap, 24);
    if ("loop" in d) cfg.loop = toBool(d.loop);
    if ("autoplay" in d) cfg.autoplay = toBool(d.autoplay);
    if ("interval" in d) cfg.interval = toNumber(d.interval, 4000);
    if ("pauseOnHover" in d) cfg.pauseOnHover = toBool(d.pauseOnHover);
    if ("arrows" in d) cfg.arrows = toBool(d.arrows);
    if ("dots" in d) cfg.dots = toBool(d.dots);
    if ("duration" in d) cfg.duration = toNumber(d.duration, 420);
    if ("startIndex" in d) cfg.startIndex = toNumber(d.startIndex, 0);
    if ("label" in d) cfg.label = d.label;

    if ("breakpoints" in d) {
      try {
        var parsed = JSON.parse(d.breakpoints);
        if (parsed && typeof parsed === "object") cfg.breakpoints = parsed;
      } catch (err) {
        if (typeof console !== "undefined") {
          console.warn("[NeoSlider] Ignoring data-breakpoints: it is not valid JSON.", el);
        }
      }
    }

    return cfg;
  }

  /* ------------------------------------------------------------------ *
   * Shared resize + visibility handling (one listener for every slider)
   * ------------------------------------------------------------------ */

  function queueResize() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      instances.forEach(function (instance) {
        instance._onResize();
      });
    });
  }

  function watch(instance) {
    instances.add(instance);
    if (!resizeObserver && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(queueResize);
    }
    if (resizeObserver) resizeObserver.observe(instance.root);
  }

  function unwatch(instance) {
    instances.delete(instance);
    if (resizeObserver) resizeObserver.unobserve(instance.root);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("resize", queueResize, { passive: true });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () {
      pageHidden = !!document.hidden;
      instances.forEach(function (instance) {
        instance._syncAutoplay();
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * NeoSlider
   * ------------------------------------------------------------------ */

  class NeoSlider {
    constructor(root, options) {
      if (!root) throw new Error("NeoSlider: an element is required.");
      if (root.__neoSlider) return root.__neoSlider;

      this.root = root;
      this._doc = root.ownerDocument || document;
      this._config = mergeConfig(NeoSlider.defaults, options || {});
      this._bps = normalizeBreakpoints(this._config.breakpoints);
      this.loop = !!this._config.loop;

      this._destroyed = false;
      this._first = true;
      this._position = 0;
      this._offset = 0;
      this._cloneCount = 0;
      this._animating = false;
      this._settleTimer = 0;
      this._autoTimer = 0;
      this._drag = null;
      this._suppressClick = false;
      this._clickTimer = 0;
      this._hovered = false;
      this._focused = false;
      this._dots = [];
      this._lastItems = null;
      this._lastGap = null;
      this._saved = new Map();
      this._prevStyle = null;
      this._handlers = null;
      this._id = ++uid;

      this.width = 0;
      this.items = 0;
      this.gap = 0;
      this.step = 0;
      this.maxIndex = 0;
      this.interactive = false;
      this._duration = 0;

      this._build();
      this._bind();

      root.__neoSlider = this;
      root.classList.add("neo-slider--ready");
      watch(this);
      this._refresh(true);
    }

    /* ---------------------------- build ---------------------------- */

    _maxConfiguredItems() {
      var max = Math.max(1, Math.floor(toNumber(this._config.items, 1)) || 1);
      this._bps.forEach(function (pair) {
        var n = Math.floor(toNumber(pair[1].items, 0));
        if (n > max) max = n;
      });
      return max;
    }

    _build() {
      var self = this;
      var root = this.root;
      var doc = this._doc;
      var cfg = this._config;
      var saved = this._saved;

      var remember = function (el, name) {
        var attrs = saved.get(el);
        if (!attrs) {
          attrs = {};
          saved.set(el, attrs);
        }
        if (!(name in attrs)) attrs[name] = el.getAttribute(name);
      };
      var set = function (el, name, value) {
        remember(el, name);
        el.setAttribute(name, value);
      };

      this._remember = remember;
      this._set = set;

      this._slides = Array.prototype.slice.call(root.children);
      this.count = this._slides.length;

      if (!root.classList.contains("neo-slider")) {
        this._addedBaseClass = true;
        root.classList.add("neo-slider");
      } else {
        this._addedBaseClass = false;
      }

      if (!root.hasAttribute("role")) set(root, "role", "region");
      if (!root.hasAttribute("aria-roledescription")) set(root, "aria-roledescription", "carousel");
      if (!root.hasAttribute("aria-label") && !root.hasAttribute("aria-labelledby")) {
        set(root, "aria-label", cfg.label || "Carousel");
      }
      remember(root, "tabindex");
      this._manageTabindex = saved.get(root).tabindex === null;

      this._addedSlideClass = [];
      for (var i = 0; i < this.count; i++) {
        var slide = this._slides[i];
        if (!slide.hasAttribute("role")) set(slide, "role", "group");
        if (!slide.hasAttribute("aria-roledescription")) set(slide, "aria-roledescription", "slide");
        if (!slide.hasAttribute("aria-label")) set(slide, "aria-label", i + 1 + " of " + this.count);
        if (!slide.classList.contains("neo-slider__slide")) {
          slide.classList.add("neo-slider__slide");
          this._addedSlideClass.push(slide);
        }
      }

      // Clone enough slides on both sides so a single-step loop always has content.
      this._cloneCount = 0;
      this._offset = 0;
      if (this.loop && this.count > 1) {
        this._cloneCount = Math.min(this._maxConfiguredItems(), this.count - 1);
        this._offset = this._cloneCount;
      }

      var stage = doc.createElement("div");
      stage.className = "neo-slider__stage";

      var viewport = doc.createElement("div");
      viewport.className = "neo-slider__viewport";

      var track = doc.createElement("div");
      track.className = "neo-slider__track";
      track.id = "neo-slider-track-" + this._id;
      track.setAttribute("aria-live", cfg.autoplay ? "off" : "polite");

      var pre = doc.createDocumentFragment();
      for (var p = this.count - this._cloneCount; p < this.count; p++) {
        if (p >= 0) pre.appendChild(this._makeClone(this._slides[p]));
      }
      track.appendChild(pre);

      for (var j = 0; j < this.count; j++) track.appendChild(this._slides[j]);

      var post = doc.createDocumentFragment();
      for (var k = 0; k < this._cloneCount; k++) post.appendChild(this._makeClone(this._slides[k]));
      track.appendChild(post);

      viewport.appendChild(track);
      stage.appendChild(viewport);
      root.insertBefore(stage, root.firstChild);

      this.stage = stage;
      this.viewport = viewport;
      this.track = track;
      this.prevBtn = null;
      this.nextBtn = null;
      this.dotsEl = null;

      if (cfg.arrows) {
        var prev = doc.createElement("button");
        prev.type = "button";
        prev.className = "neo-slider__arrow neo-slider__arrow--prev";
        prev.setAttribute("aria-label", "Previous slide");
        prev.setAttribute("aria-controls", track.id);
        prev.innerHTML = SVG_PREV;
        stage.appendChild(prev);

        var next = doc.createElement("button");
        next.type = "button";
        next.className = "neo-slider__arrow neo-slider__arrow--next";
        next.setAttribute("aria-label", "Next slide");
        next.setAttribute("aria-controls", track.id);
        next.innerHTML = SVG_NEXT;
        stage.appendChild(next);

        this.prevBtn = prev;
        this.nextBtn = next;
      }

      if (cfg.dots) {
        var dots = doc.createElement("div");
        dots.className = "neo-slider__dots";
        dots.setAttribute("role", "group");
        dots.setAttribute("aria-label", "Slide navigation");
        root.appendChild(dots);
        this.dotsEl = dots;
      }

      // Keep a reference to this for clone creation helper closures.
      void self;
    }

    _makeClone(slide) {
      var clone = slide.cloneNode(true);

      clone.removeAttribute("id");
      var withId = clone.querySelectorAll("[id]");
      for (var i = 0; i < withId.length; i++) withId[i].removeAttribute("id");

      // Clones never take part in form submission.
      var named = clone.querySelectorAll("input[name], select[name], textarea[name], button[name]");
      for (var j = 0; j < named.length; j++) named[j].removeAttribute("name");

      // inert covers modern browsers; tabindex is a belt-and-braces fallback.
      var focusable = clone.querySelectorAll("a, button, input, select, textarea, [tabindex]");
      for (var k = 0; k < focusable.length; k++) focusable[k].setAttribute("tabindex", "-1");

      clone.setAttribute("aria-hidden", "true");
      clone.setAttribute("data-neo-slider-clone", "");
      clone.inert = true;

      return clone;
    }

    /* ---------------------------- events --------------------------- */

    _bind() {
      var self = this;
      var root = this.root;
      var vp = this.viewport;

      var h = {
        transitionend: function (e) {
          if (e.target === self.track && e.propertyName === "transform") self._settle();
        },
        prev: function () {
          self.prev();
        },
        next: function () {
          self.next();
        },
        dots: function (e) {
          var btn = e.target.closest ? e.target.closest("[data-neo-dot]") : null;
          if (btn && self.dotsEl.contains(btn)) self.goTo(Number(btn.getAttribute("data-neo-dot")));
        },
        pointerdown: function (e) {
          self._onPointerDown(e);
        },
        pointermove: function (e) {
          self._onPointerMove(e);
        },
        pointerup: function (e) {
          self._onPointerUp(e, false);
        },
        pointercancel: function (e) {
          self._onPointerUp(e, true);
        },
        pointerleave: function () {
          if (self._drag && !self._drag.axis) self._drag = null;
        },
        click: function (e) {
          if (self._suppressClick) {
            e.preventDefault();
            e.stopPropagation();
            self._suppressClick = false;
            clearTimeout(self._clickTimer);
            self._clickTimer = 0;
          }
        },
        dragstart: function (e) {
          if (self._drag) e.preventDefault();
        },
        keydown: function (e) {
          self._onKeyDown(e);
        },
        enter: function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          self._hovered = true;
          self._syncAutoplay();
        },
        leave: function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          self._hovered = false;
          self._syncAutoplay();
        },
        focusin: function () {
          self._focused = true;
          self._syncAutoplay();
        },
        focusout: function (e) {
          if (!e.relatedTarget || !root.contains(e.relatedTarget)) {
            self._focused = false;
            self._syncAutoplay();
          }
        }
      };

      this._handlers = h;

      this.track.addEventListener("transitionend", h.transitionend);
      if (this.prevBtn) this.prevBtn.addEventListener("click", h.prev);
      if (this.nextBtn) this.nextBtn.addEventListener("click", h.next);
      if (this.dotsEl) this.dotsEl.addEventListener("click", h.dots);

      vp.addEventListener("pointerdown", h.pointerdown);
      vp.addEventListener("pointermove", h.pointermove);
      vp.addEventListener("pointerup", h.pointerup);
      vp.addEventListener("pointercancel", h.pointercancel);
      vp.addEventListener("pointerleave", h.pointerleave);
      vp.addEventListener("click", h.click, true);
      vp.addEventListener("dragstart", h.dragstart);

      root.addEventListener("keydown", h.keydown);
      root.addEventListener("pointerenter", h.enter);
      root.addEventListener("pointerleave", h.leave);
      root.addEventListener("focusin", h.focusin);
      root.addEventListener("focusout", h.focusout);
    }

    _onKeyDown(e) {
      if (!this.interactive || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;

      var target = e.target;
      if (target) {
        var tag = (target.tagName || "").toUpperCase();
        if (target.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.prev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this.next();
      }
    }

    _onPointerDown(e) {
      if (this._drag || !this.interactive || this.count < 2) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.isPrimary === false) return;

      this._drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        baseX: 0,
        axis: null,
        moved: false
      };
    }

    _onPointerMove(e) {
      var d = this._drag;
      if (!d || e.pointerId !== d.id) return;

      var dx = e.clientX - d.startX;
      var dy = e.clientY - d.startY;

      if (!d.axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

        // Vertical gesture: let the page scroll.
        if (Math.abs(dy) >= Math.abs(dx)) {
          this._drag = null;
          return;
        }

        d.axis = "x";

        // Freeze any running animation at its current visual position before disabling transitions.
        var visualX = this._currentX();
        this._clearSettle();
        this._animating = false;
        this.root.classList.add("neo-slider--dragging");
        this.track.style.transform = "translate3d(" + visualX + "px, 0, 0)";
        d.baseX = visualX;

        try {
          this.viewport.setPointerCapture(e.pointerId);
        } catch (err) {
          /* pointer capture is a nice-to-have */
        }

        this._syncAutoplay();
      }

      d.moved = true;
      var x = d.baseX + dx;

      if (!this.loop) {
        var minX = -this.maxIndex * this.step;
        if (x > 0) x *= 0.35;
        else if (x < minX) x = minX + (x - minX) * 0.35;
      }

      this.track.style.transform = "translate3d(" + x + "px, 0, 0)";
      if (e.cancelable) e.preventDefault();
    }

    _onPointerUp(e, cancelled) {
      var d = this._drag;
      if (!d || e.pointerId !== d.id) return;

      this._drag = null;

      if (d.axis) {
        try {
          this.viewport.releasePointerCapture(e.pointerId);
        } catch (err) {
          /* already released */
        }
      }

      if (!d.axis) return;

      this.root.classList.remove("neo-slider--dragging");

      if (d.moved) {
        this._suppressClick = true;
        clearTimeout(this._clickTimer);
        this._clickTimer = setTimeout(() => {
          this._suppressClick = false;
          this._clickTimer = 0;
        }, 80);
      }

      var x = this._currentX();
      var baseU = -d.baseX / this.step;
      var rawU = -x / this.step;
      var delta = rawU - baseU;
      var threshold = Math.min(0.2, Math.max(0.1, 48 / this.step));
      var units;

      if (cancelled || Math.abs(delta) <= threshold) {
        units = Math.round(baseU);
      } else if (delta > 0) {
        units = delta >= 1 ? Math.round(rawU) : Math.ceil(rawU);
      } else {
        units = -delta >= 1 ? Math.round(rawU) : Math.floor(rawU);
      }

      var pos = units - (this.loop ? this._offset : 0);
      if (this.loop) {
        var min = -this._offset;
        var max = this.count + this._offset - 1;
        pos = clamp(pos, min, max);
      } else {
        pos = clamp(pos, 0, this.maxIndex);
      }

      this._moveTo(pos, { force: true });
    }

    _currentX() {
      var transform = window.getComputedStyle(this.track).transform;
      if (!transform || transform === "none") return 0;

      var match = /^matrix(3d)?\((.+)\)$/.exec(transform);
      if (!match) return 0;

      var values = match[2].split(",").map(Number);
      return match[1] ? values[12] || 0 : values[4] || 0;
    }

    /* ---------------------------- layout --------------------------- */

    _resolve(width) {
      var out = Object.assign({}, this._config);
      for (var i = 0; i < this._bps.length; i++) {
        if (width >= this._bps[i][0]) Object.assign(out, this._bps[i][1]);
      }
      return out;
    }

    _onResize() {
      if (!this._destroyed) this._refresh(false);
    }

    _refresh(forceSnap) {
      var root = this.root;
      var win = this._doc.defaultView || window;
      var width = this.viewport.clientWidth;
      if (!width) return;

      var cfg = this._resolve(win.innerWidth);
      var items = Math.max(1, Math.floor(toNumber(cfg.items, 1)) || 1);
      var gap = Math.max(0, toNumber(cfg.gap, 24));
      var baseDuration = Math.max(0, toNumber(cfg.duration, 420));
      var reduceMotion = !!(motionQuery && motionQuery.matches);
      var maxIndex = this.loop ? Math.max(0, this.count - 1) : Math.max(0, this.count - items);
      var interactive = this.count > items;

      var changed =
        width !== this.width ||
        items !== this.items ||
        gap !== this.gap ||
        maxIndex !== this.maxIndex ||
        interactive !== this.interactive;

      this.width = width;
      this.items = items;
      this.gap = gap;
      this.maxIndex = maxIndex;
      this.interactive = interactive;
      this._duration = reduceMotion ? 0 : baseDuration;
      this.step = (width + gap) / items;

      if (!this._prevStyle) {
        this._prevStyle = {
          items: root.style.getPropertyValue("--ns-items"),
          gap: root.style.getPropertyValue("--ns-gap"),
          duration: root.style.getPropertyValue("--ns-duration")
        };
      }

      root.style.setProperty("--ns-items", items);
      root.style.setProperty("--ns-gap", gap + "px");
      root.style.setProperty("--ns-duration", this._duration + "ms");

      if (!changed && !forceSnap) return;

      if (this._first) {
        var start = Math.trunc(toNumber(this._config.startIndex, 0));
        this._position = !this.count ? 0 : this.loop ? mod(start, this.count) : clamp(start, 0, this.maxIndex);
        this._first = false;
      } else if (!this.count) {
        this._position = 0;
      } else if (this.loop) {
        this._position = mod(this._position, this.count);
      } else {
        this._position = clamp(this._position, 0, this.maxIndex);
      }

      if (this._drag) {
        try {
          this.viewport.releasePointerCapture(this._drag.id);
        } catch (err) {
          /* already released */
        }
        this._drag = null;
      }
      root.classList.remove("neo-slider--dragging");
      this._clearSettle();
      this._animating = false;

      if (this._manageTabindex) {
        if (interactive) root.setAttribute("tabindex", "0");
        else root.removeAttribute("tabindex");
      }

      root.classList.toggle("neo-slider--static", !interactive);

      this._syncControls();
      this._render(false);
      this._syncAutoplay();

      if (this._lastItems !== items || this._lastGap !== gap) {
        this._lastItems = items;
        this._lastGap = gap;
        this._emit("neo:layout", {
          index: this._activeIndex(),
          items: items,
          gap: gap,
          slides: this.count,
          loop: this.loop,
          interactive: interactive
        });
      }
    }

    _syncControls() {
      var show = this.interactive;

      if (this.prevBtn) this.prevBtn.hidden = !show;
      if (this.nextBtn) this.nextBtn.hidden = !show;

      if (this.dotsEl) {
        var dotCount = show ? (this.loop ? this.count : this.maxIndex + 1) : 0;

        if (this._dots.length !== dotCount) {
          this.dotsEl.textContent = "";
          this._dots = [];
          for (var i = 0; i < dotCount; i++) {
            var dot = this._doc.createElement("button");
            dot.type = "button";
            dot.className = "neo-slider__dot";
            dot.setAttribute("data-neo-dot", String(i));
            dot.setAttribute("aria-label", "Go to slide " + (i + 1));
            this.dotsEl.appendChild(dot);
            this._dots.push(dot);
          }
        }

        this.dotsEl.hidden = dotCount === 0;
      }

      this._updateActive();
    }

    _activeIndex() {
      if (!this.count) return 0;
      return this.loop ? mod(this._position, this.count) : clamp(this._position, 0, this.maxIndex);
    }

    _updateActive() {
      var active = this._activeIndex();

      for (var i = 0; i < this._dots.length; i++) {
        var dot = this._dots[i];
        if (i === active) {
          if (dot.getAttribute("aria-current") !== "true") dot.setAttribute("aria-current", "true");
        } else if (dot.hasAttribute("aria-current")) {
          dot.removeAttribute("aria-current");
        }
      }

      if (this.prevBtn) this.prevBtn.disabled = !this.loop && active <= 0;
      if (this.nextBtn) this.nextBtn.disabled = !this.loop && active >= this.maxIndex;
    }

    _render(animate) {
      var p = this._position + (this.loop ? this._offset : 0);
      var x = -(p * this.step);
      var transform = "translate3d(" + x + "px, 0, 0)";

      if (animate) {
        this.root.classList.remove("neo-slider--snapping");
        this.track.style.transform = transform;
        return;
      }

      this.root.classList.add("neo-slider--snapping");
      this.track.style.transform = transform;
      // Flush styles so the next animated move starts from this exact position.
      void this.track.offsetWidth;
      this.root.classList.remove("neo-slider--snapping");
    }

    _clearSettle() {
      if (this._settleTimer) {
        clearTimeout(this._settleTimer);
        this._settleTimer = 0;
      }
    }

    _settle() {
      this._clearSettle();
      this._animating = false;
      if (this._destroyed || this._drag) return;

      if (this.loop && this.count) {
        var n = mod(this._position, this.count);
        if (n !== this._position) {
          this._position = n;
          this._render(false);
        }
      }

      this._updateActive();
    }

    /* ---------------------------- motion --------------------------- */

    _moveTo(pos, opts) {
      opts = opts || {};
      if (!this.interactive || !this.count) return;

      var animate = opts.animate !== false;
      var offset = this.loop ? this._offset : 0;

      if (this.loop) {
        var min = -offset;
        var max = this.count + offset - 1;

        // Rapid clicks can exhaust the clones. Teleport to the identical real slide, then step.
        if (pos < min || pos > max) {
          var current = mod(this._position, this.count);
          var dir = pos > this._position ? 1 : -1;
          this._position = current;
          this._clearSettle();
          this.root.classList.remove("neo-slider--dragging");
          this._render(false);
          pos = current + dir;
        }

        var currentActive = mod(this._position, this.count);
        if (!opts.force && pos === currentActive) {
          if (this._position !== pos) {
            this._position = pos;
            this._clearSettle();
            this.root.classList.remove("neo-slider--dragging");
            this._render(false);
            this._animating = false;
            this._updateActive();
          }
          this._syncAutoplay();
          return;
        }
      } else {
        pos = clamp(pos, 0, this.maxIndex);
        if (!opts.force && pos === this._position) {
          this._syncAutoplay();
          return;
        }
      }

      var before = this._activeIndex();
      this._position = pos;
      this._clearSettle();
      this.root.classList.remove("neo-slider--dragging");

      var x = -((pos + offset) * this.step);

      if (animate && this._duration > 0) {
        this.root.classList.remove("neo-slider--snapping");
        this.track.style.transform = "translate3d(" + x + "px, 0, 0)";
        this._animating = true;
        this._settleTimer = setTimeout(() => {
          this._settleTimer = 0;
          this._settle();
        }, this._duration + 90);
      } else {
        this._render(false);
        this._animating = false;
        this._settle();
      }

      this._updateActive();
      this._syncAutoplay();

      var after = this._activeIndex();
      if (before !== after) {
        this._emit("neo:change", {
          index: after,
          previous: before,
          items: this.items,
          gap: this.gap,
          slides: this.count,
          loop: this.loop,
          autoplay: !!opts.autoplay
        });
      }
    }

    next(opts) {
      if (!this.interactive) return;
      var animate = !(opts && opts.animate === false);

      if (this.loop) {
        this._moveTo(this._position + 1, { animate: animate });
      } else if (this._position < this.maxIndex) {
        this._moveTo(this._position + 1, { animate: animate });
      }
    }

    prev(opts) {
      if (!this.interactive) return;
      var animate = !(opts && opts.animate === false);

      if (this.loop) {
        this._moveTo(this._position - 1, { animate: animate });
      } else if (this._position > 0) {
        this._moveTo(this._position - 1, { animate: animate });
      }
    }

    goTo(index, opts) {
      if (!this.interactive) return;
      var n = Math.trunc(toNumber(index, this._position));
      var pos = this.loop ? mod(n, this.count) : clamp(n, 0, this.maxIndex);
      this._moveTo(pos, { animate: !(opts && opts.animate === false) });
    }

    refresh() {
      if (this._destroyed) return;
      this._refresh(true);
    }

    /* --------------------------- autoplay -------------------------- */

    _clearAutoplay() {
      if (this._autoTimer) {
        clearTimeout(this._autoTimer);
        this._autoTimer = 0;
      }
    }

    _syncAutoplay() {
      this._clearAutoplay();
      if (this._destroyed || !this._config.autoplay || !this.interactive) return;

      var paused =
        this._focused ||
        (this._config.pauseOnHover !== false && this._hovered) ||
        !!this._drag ||
        pageHidden ||
        !!this._doc.hidden;

      if (paused) return;

      var interval = Math.max(250, toNumber(this._config.interval, 4000));
      this._autoTimer = setTimeout(() => {
        this._autoTimer = 0;
        this._tick();
      }, interval);
    }

    _tick() {
      if (this._destroyed || !this.interactive || this._drag) return;

      if (this.loop) {
        this._moveTo(this._position + 1, { autoplay: true });
      } else if (this._position >= this.maxIndex) {
        this._moveTo(0, { autoplay: true });
      } else {
        this._moveTo(this._position + 1, { autoplay: true });
      }
    }

    /* ---------------------------- events --------------------------- */

    _emit(name, detail) {
      var win = this._doc.defaultView || window;
      var event;

      try {
        event = new win.CustomEvent(name, { detail: detail, bubbles: true });
      } catch (err) {
        event = this._doc.createEvent("CustomEvent");
        event.initCustomEvent(name, true, true, detail);
      }

      this.root.dispatchEvent(event);

      if (name === "neo:change" && typeof this._config.onChange === "function") {
        this._config.onChange.call(this.root, detail);
      }
    }

    /* ---------------------------- destroy -------------------------- */

    destroy() {
      if (this._destroyed) return;
      this._destroyed = true;

      this._clearSettle();
      this._clearAutoplay();
      clearTimeout(this._clickTimer);
      this._clickTimer = 0;
      this._suppressClick = false;
      unwatch(this);

      if (this._drag) {
        try {
          this.viewport.releasePointerCapture(this._drag.id);
        } catch (err) {
          /* already released */
        }
        this._drag = null;
      }

      var h = this._handlers || {};
      this.track.removeEventListener("transitionend", h.transitionend);
      if (this.prevBtn) this.prevBtn.removeEventListener("click", h.prev);
      if (this.nextBtn) this.nextBtn.removeEventListener("click", h.next);
      if (this.dotsEl) this.dotsEl.removeEventListener("click", h.dots);

      this.viewport.removeEventListener("pointerdown", h.pointerdown);
      this.viewport.removeEventListener("pointermove", h.pointermove);
      this.viewport.removeEventListener("pointerup", h.pointerup);
      this.viewport.removeEventListener("pointercancel", h.pointercancel);
      this.viewport.removeEventListener("pointerleave", h.pointerleave);
      this.viewport.removeEventListener("click", h.click, true);
      this.viewport.removeEventListener("dragstart", h.dragstart);

      this.root.removeEventListener("keydown", h.keydown);
      this.root.removeEventListener("pointerenter", h.enter);
      this.root.removeEventListener("pointerleave", h.leave);
      this.root.removeEventListener("focusin", h.focusin);
      this.root.removeEventListener("focusout", h.focusout);

      // Put the original slides back in the root, in their original order.
      var fragment = this._doc.createDocumentFragment();
      for (var i = 0; i < this._slides.length; i++) fragment.appendChild(this._slides[i]);
      if (this.stage && this.stage.parentNode) this.stage.parentNode.insertBefore(fragment, this.stage);
      if (this.stage) this.stage.remove();
      if (this.dotsEl) this.dotsEl.remove();

      this._addedSlideClass.forEach(function (slide) {
        slide.classList.remove("neo-slider__slide");
      });

      this._saved.forEach(function (attrs, el) {
        Object.keys(attrs).forEach(function (name) {
          var value = attrs[name];
          if (value === null) el.removeAttribute(name);
          else el.setAttribute(name, value);
        });
      });

      if (this._prevStyle) {
        var style = this.root.style;
        var props = ["items", "gap", "duration"];
        props.forEach(function (prop) {
          var value = this._prevStyle[prop];
          if (value) style.setProperty("--ns-" + prop, value);
          else style.removeProperty("--ns-" + prop);
        }, this);
      }
      if (this.root.getAttribute("style") === "") this.root.removeAttribute("style");

      this.track.style.transform = "";
      this.root.classList.remove(
        "neo-slider--static",
        "neo-slider--snapping",
        "neo-slider--dragging",
        "neo-slider--ready"
      );
      if (this._addedBaseClass) this.root.classList.remove("neo-slider");

      if (this.root.__neoSlider === this) delete this.root.__neoSlider;
    }
  }

  /* ------------------------------------------------------------------ *
   * Static API
   * ------------------------------------------------------------------ */

  NeoSlider.version = VERSION;
  NeoSlider.defaults = DEFAULTS;

  NeoSlider.configure = function (options) {
    NeoSlider.defaults = mergeConfig(NeoSlider.defaults, options || {});
    return NeoSlider;
  };

  NeoSlider.getInstance = function (el) {
    return el ? el.__neoSlider || null : null;
  };

  NeoSlider.autoInit = function (scope) {
    var container = scope || document;
    var nodes = container.querySelectorAll("[data-neo-slider]");
    var created = [];

    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].__neoSlider) created.push(new NeoSlider(nodes[i], readData(nodes[i])));
    }

    return created;
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        NeoSlider.autoInit();
      });
    } else {
      NeoSlider.autoInit();
    }
  }

  return NeoSlider;
});
