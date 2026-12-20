# Neo Slider

**Sliders, without the weight.** A tiny, dependency-free responsive carousel. Two files, no build step, no runtime dependencies.

- **3.5 kB gzipped in total** (2.6 kB JS + 0.9 kB CSS). Raw minified files total 7.3 kB.
- **Cascading breakpoints.** Set item counts and gaps at any number of min-widths, like media queries.
- **A truly round loop.** Previous on the first slide brings the last slide in right before it. Turn loop off for clean, disabled edges.
- **Arrows, dots and swipe.** Animated sliding, arrow and dot transitions. Drag or swipe with mouse, touch or pen.
- **Autoplay on your interval.** Set `autoplay` and `interval`.
- **Any number of sliders.** Share one config or give each slider its own. One shared resize listener and one `requestAnimationFrame` pass keep a page full of sliders calm.
- **A quiet default.** A 24 px gap keeps slides grouped but distinct. Arrows are 44 px targets; dots are 32 × 44 px around an 8 px mark that grows into a pill when active.

The library is two files: `dist/neo-slider.min.css` and `dist/neo-slider.min.js`.

> **Size note:** the 5 kB target is met by the compressed transfer size (gzip 3.5 kB, Brotli 3.1 kB). The raw minified files total 7.3 kB.

## Quick start

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/AslamSnippets/neo-slider@v1.0.0/dist/neo-slider.min.css">

<div
  data-neo-slider
  data-items="1"
  data-gap="24"
  data-loop="true"
  data-autoplay="true"
  data-interval="4500"
  data-breakpoints='{
    "640":  { "items": 2, "gap": 20 },
    "900":  { "items": 3, "gap": 24 },
    "1200": { "items": 4 }
  }'
>
  <article>…</article>
  <article>…</article>
  <article>…</article>
  <article>…</article>
</div>

<script src="https://cdn.jsdelivr.net/gh/AslamSnippets/neo-slider@v1.0.0/dist/neo-slider.min.js" defer></script>
```

The direct element children of a `data-neo-slider` element become the slides. Neo Slider builds the track, inert clones, arrows and dots around them, then auto-initializes every `[data-neo-slider]`. Without JavaScript, all slides remain visible. Pin a version in production. Run `npm run build` for unminified copies in `dist/`.

If all slides fit at the current breakpoint, arrows and dots hide, clones hide, the track moves to the first slide, and the slider stops intercepting input.

## JavaScript

```js
const slider = new NeoSlider(document.querySelector('#featured'), {
  items: 1,
  gap: 24,
  loop: true,
  autoplay: true,
  interval: 4500,
  duration: 420,
  breakpoints: {
    640:  { items: 2, gap: 20 },
    900:  { items: 3 },
    1200: { items: 4 }
  }
});

slider.next();
slider.prev();
slider.goTo(2);
```

Use `NeoSlider.getInstance(element)` for an existing slider. `new NeoSlider(...)` returns the same object.

## Breakpoints and multiple sliders

Breakpoints are **min-widths in pixels**, mobile-first. Base options apply first; every matching breakpoint is layered on top from smallest to largest, so later matches win. Each breakpoint can override `items` and `gap`. Evaluation uses `window.innerWidth`. On resize the track snaps to the nearest valid position; a breakpoint with fewer items than slides visible is capped at the slide count.

```html
<!-- Per-slider overrides on top of defaults -->
<div data-neo-slider data-loop="false" data-autoplay="false" data-gap="16"
     data-breakpoints='{"700":{"items":2}}'>…</div>
```

```html
<!-- Shared defaults for sliders created afterwards -->
<script src="https://cdn.jsdelivr.net/gh/AslamSnippets/neo-slider@v1.0.0/dist/neo-slider.min.js"></script>
<script>
  NeoSlider.configure({
    gap: 24,
    loop: true,
    breakpoints: { 640: { items: 2 }, 900: { items: 3 } }
  });
</script>
```

Call `configure()` before auto-init. With a synchronous script in `<head>`, auto-init waits for `DOMContentLoaded`, so an inline call after it runs first. With `defer`, create sliders with `new NeoSlider(...)` and pass options, or call `NeoSlider.autoInit()` after configuring. `configure()` is a shallow update of the shared defaults; per-slider values override defaults, and a per-slider `breakpoints` object replaces the shared breakpoint map.

## Options

Every option works as a data attribute (kebab-case, for example `data-interval`) and as a JavaScript key. Boolean data attributes treat `"false"`, `"0"`, `"no"` and `"off"` as false; any other value, including a bare attribute, means true. Unknown attributes are ignored.

| Option | Data attribute | Default | Description |
| --- | --- | --- | --- |
| `items` | `data-items` | `1` | Slides visible at the base width. Capped at the slide count. |
| `gap` | `data-gap` | `24` | Space between slides in px. |
| `breakpoints` | `data-breakpoints` | `{}` | JSON map of min-width px to `{ items, gap }`. Use single quotes around the attribute. |
| `loop` | `data-loop` | `true` | Rounded, one-slide-at-a-time looping. `false` disables arrows at both edges. |
| `autoplay` | `data-autoplay` | `false` | Advance automatically every `interval`. |
| `interval` | `data-interval` | `4000` | Milliseconds between autoplay moves (minimum 250). |
| `arrows` | `data-arrows` | `true` | Render previous/next buttons. |
| `dots` | `data-dots` | `true` | Render navigation dots. |
| `duration` | `data-duration` | `420` | Slide animation time in ms. `0` removes sliding animation. |

### Navigation rules

- **Loop on:** dots = slide count; the active dot is the first visible slide. Next from the last slide wraps forward to the first; previous from the first wraps backward to the last clone, so the last slide arrives right before the first. Arrows move one slide per click. Before each arrow or autoplay step the track silently lines up with the real slide, so rapid clicks cannot run out of clones.
- **Loop off:** dots = `slide count − items + 1` (when interactive). Arrows disable at the start and end. Autoplay wraps from the last position back to the first and keeps going.
- **Swipe/drag:** locks horizontally after 6 px so vertical gestures stay with the page. Dragging past 10–20% of one slide step (capped at 48 px) changes slide; dragging a full step or more can skip slides. A click after a drag is suppressed. With loop off, dragging past an edge resists and snaps back.
- **Autoplay:** restarts its interval after every move. It does not pause on hover or focus. Browsers may slow timers in hidden tabs.
- **Controls are generated.** Do not add your own `.ns-a` or `.ns-b` buttons inside the root before initialization.

## API

| Method | Description |
| --- | --- |
| `next()` | Move forward one slide. No-op at the end when loop is off. |
| `prev()` | Move back one slide. No-op at the start when loop is off. |
| `goTo(index)` | Go to a zero-based index. Wraps when looping; clamps otherwise. |

| Static member | Description |
| --- | --- |
| `NeoSlider.getInstance(el)` | Slider API object attached to an element, or `null`. |
| `NeoSlider.autoInit(scope?)` | Initialize uninitialized `[data-neo-slider]` elements in `scope`. |
| `NeoSlider.configure(options)` | Shallow-merge options into the shared defaults for future sliders. |
| `NeoSlider.defaults` | Current shared defaults object. |
| `NeoSlider.version` | `"1.0.0"`. |

There are no custom events, `onChange` callback, `destroy()` or keyboard handler in this minimal build.

## Styling and markup

Theme with CSS custom properties on `.neo-slider` or any wrapper:

```css
.my-carousel {
  --ns-dot-active: #e8552d;
  --ns-dot-hover: rgba(232, 85, 45, 0.55);
  --ns-hover-bg: #17211c;
  --ns-focus: #1f6feb;
  --ns-ease: cubic-bezier(0.22, 0.61, 0.36, 1);
}
```

`--ns-items`, `--ns-gap` and `--ns-duration` are set by the script; set them through options. Original slides receive `.ns-i`. Generated markup:

```html
<div class="neo-slider">
  <div class="ns-v">
    <div class="ns-t"><!-- clones, slides, clones --></div>
    <button type="button" class="ns-a ns-p" data-na="-1" aria-label="Previous">‹</button>
    <button type="button" class="ns-a ns-n" data-na="1" aria-label="Next">›</button>
  </div>
  <div class="ns-d">
    <button type="button" class="ns-b" aria-label="Slide"></button>
    …
  </div>
</div>
```

- `.ns-v` clips slides and holds the arrows (so arrow shadows stay visible). `.ns-t` is the flex track; `.ns-i` is a slide.
- `.ns-c` marks a clone. Clones are `aria-hidden="true"`, `inert`, and have `id` attributes removed. When every slide fits, clones are hidden.
- `.ns-a` is an arrow (`.ns-p` previous, `.ns-n` next). `.ns-d` holds dot buttons `.ns-b`; the active dot gets `.on`.
- Dragging adds `.ns-g` to the root (disables track transitions and text selection). Silent snaps add `.ns-k` for one style flush. The static state uses `.ns-z`.

## Browser support and files

Current Chrome, Edge, Firefox and Safari. Needs CSS custom properties, flexbox `gap`, Pointer Events, `DOMMatrixReadOnly`, `inert` and object spread. Internet Explorer is not supported.

Measured by `npm run size`:

| File | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| `dist/neo-slider.min.js` | 5,427 B | 2,684 B | 2,366 B |
| `dist/neo-slider.min.css` | 1,895 B | 857 B | 711 B |
| **Total** | **7,322 B** | **3,541 B** | **3,077 B** |

Gzip and Brotli totals are below 5 kB; the raw total is not. The build adds only a short license banner to each file.

## Development

```bash
npm install        # installs esbuild, the only dev tool
npm run build      # writes dist/neo-slider.js, .min.js, .css, .min.css
npm run size       # prints raw, gzip and brotli sizes
npm run serve      # python3 -m http.server on http://localhost:3001
```

Sources: `src/neo-slider.js`, `src/neo-slider.css`. Built files live in `dist/` and are committed for jsDelivr.

## License

[MIT](LICENSE) © 2026 AslamSnippets
