# Neo Slider

**Sliders, without the weight.** A tiny, dependency-free responsive carousel for the quiet web.

- **~7.7 kB gzipped in total** (6.5 kB JS + 1.2 kB CSS). No jQuery, no runtime dependencies.
- **Breakpoints that cascade** like media queries. Set how many items show at any number of min-widths.
- **A truly round loop.** Previous on the first slide brings the last slide in right before it. Turn loop off for clean, disabled edges.
- **Arrows, dots, swipe and keyboard.** Animated sliding, arrow and dot transitions. Drag or swipe with mouse, touch or pen.
- **Autoplay on your interval.** Pauses on hover (optional), focus, dragging and hidden tabs.
- **Any number of sliders.** Share one config or give each slider its own. Tested with 120 sliders on one page.
- **Quiet, accessible defaults.** Semantic ARIA, visible focus, 44 px arrow targets, reduced-motion support, and a 24 px default gap that follows proximity-based grouping.

The demo page is `index.html` (run `npm run serve` and open `http://localhost:3001`). The library is two files: `dist/neo-slider.min.css` and `dist/neo-slider.min.js`.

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
  data-label="Field notes"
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

The direct element children of a `data-neo-slider` element become the slides. Neo Slider builds the track, inert clones, arrows, dots and keyboard/pointer handling around them, then auto-initializes every `[data-neo-slider]`. Without JavaScript, all slides remain visible. Pin a version in production. Run `npm run build` for unminified copies in `dist/`.

If all slides fit at the current breakpoint, arrows and dots hide and the slider stops intercepting input.

## JavaScript

```js
const slider = new NeoSlider(document.querySelector('#featured'), {
  items: 1, gap: 24, loop: true, autoplay: true, interval: 4500, duration: 420,
  breakpoints: {
    640:  { items: 2, gap: 20 },
    900:  { items: 3 },
    1200: { items: 4 }
  },
  label: 'Featured stories',
  onChange: ({ index }) => console.log('Now starting at slide', index + 1)
});

slider.next();
slider.prev();
slider.goTo(2);
slider.destroy();
```

Use `NeoSlider.getInstance(element)` for an auto-initialized slider. Pass `{ animate: false }` to `next`, `prev` or `goTo` for an instant move.

## Breakpoints and multiple sliders

Breakpoints are **min-widths in pixels**, mobile-first. Base options apply first; every matching breakpoint is layered on top from smallest to largest; later matches win. Inside a breakpoint you can override `items`, `gap` and `duration`. Evaluation uses `window.innerWidth`. On resize the track snaps to the nearest valid position.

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
    gap: 24, loop: true,
    breakpoints: { 640: { items: 2 }, 900: { items: 3 } }
  });
</script>
```

Call `configure()` before auto-init. With a synchronous script in `<head>`, auto-init waits for `DOMContentLoaded`, so an inline call after it runs first. With `defer`, create sliders with `new NeoSlider(...)` and pass options. Per-slider values override defaults; existing instances keep the options they were created with. All instances share one `resize` listener and one `ResizeObserver`.

## Options

Every option except `onChange` works as a data attribute (kebab-case). Booleans accept `"true"`, `"false"`, `"1"`, `"0"`, `"yes"`, `"no"`, `"on"`, `"off"`; a bare `data-loop` means true.

| Option | Data attribute | Default | Description |
| --- | --- | --- | --- |
| `items` | `data-items` | `1` | Slides visible at the base width. |
| `gap` | `data-gap` | `24` | Space between slides in px. |
| `breakpoints` | `data-breakpoints` | `{}` | JSON map of min-width px to `{ items, gap, duration }`. Use single quotes around the attribute. |
| `loop` | `data-loop` | `true` | Rounded, one-slide-at-a-time looping. `false` disables arrows at both edges. |
| `autoplay` | `data-autoplay` | `false` | Advance automatically every `interval`. |
| `interval` | `data-interval` | `4000` | Milliseconds between autoplay moves (minimum 250). |
| `pauseOnHover` | `data-pause-on-hover` | `true` | Pause autoplay while a mouse pointer is over the slider. Focus and hidden tabs always pause it. |
| `arrows` | `data-arrows` | `true` | Render previous/next buttons. |
| `dots` | `data-dots` | `true` | Render navigation dots. |
| `duration` | `data-duration` | `420` | Slide animation time in ms. `0` removes animation. Reduced-motion sets it to `0`. |
| `startIndex` | `data-start-index` | `0` | Zero-based slide shown first. |
| `label` | `data-label` | `"Carousel"` | Accessible name for the region. Ignored if the element already has `aria-label` or `aria-labelledby`. |
| `onChange` | — | `null` | Callback receiving the same detail object as `neo:change`. `this` is the slider root. |

### Navigation rules

- **Loop on:** dots = slide count; the active dot is the first visible slide. Next from the last slide wraps to the first; previous from the first wraps to the last. Arrows move one slide per click. A long swipe can skip extra slides. After a wrap the track snaps silently to real slides, not clones.
- **Loop off:** dots = `slide count − items + 1`. Arrows disable at the start and end. Autoplay wraps from the last position back to the first and keeps going.
- **Swipe/drag:** locks horizontally after 6 px and suppresses the click after a drag. Vertical gestures stay with the page. Dragging past roughly 10–20% of a slide step (capped at 48 px) changes slide. With loop off, dragging past an edge resists and snaps back.
- **Controls are generated.** Do not add your own `.neo-slider__arrow` or `.neo-slider__dots` inside the root before initialization.

## API

| Method | Description |
| --- | --- |
| `next(options?)` | Move forward one slide. No-op at the end when loop is off. |
| `prev(options?)` | Move back one slide. No-op at the start when loop is off. |
| `goTo(index, options?)` | Go to a zero-based index. Wraps when looping; clamps otherwise. |
| `refresh()` | Resolve the active breakpoint again and snap to the current slide. |
| `destroy()` | Stop timers/listeners, restore original slides and attributes, remove generated markup. |

| Static member | Description |
| --- | --- |
| `NeoSlider.getInstance(el)` | Instance attached to an element, or `null`. |
| `NeoSlider.autoInit(scope?)` | Initialize uninitialized `[data-neo-slider]` elements in `scope`. |
| `NeoSlider.configure(options)` | Merge options into defaults for future instances. |
| `NeoSlider.defaults` | Current defaults object. |
| `NeoSlider.version` | `"1.0.0"`. |

### Events

Bubbling `CustomEvent`s on the slider root.

| Event | Fires when | `event.detail` |
| --- | --- | --- |
| `neo:change` | Active start index changes, at the start of the move. | `{ index, previous, items, gap, slides, loop, autoplay }` |
| `neo:layout` | Initial layout and whenever a breakpoint changes `items` or `gap`. | `{ index, items, gap, slides, loop, interactive }` |

`detail.autoplay` is `true` for autoplay ticks. `onChange(detail)` receives the same object.

## Styling, accessibility and UX

Theme with CSS custom properties on `.neo-slider` or any wrapper:

```css
.my-carousel {
  --ns-dot-active: #e8552d;
  --ns-dot-hover: rgba(232, 85, 45, 0.55);
  --ns-control-bg: #ffffff;
  --ns-control-fg: #17211c;
  --ns-control-hover-bg: #17211c;
  --ns-control-hover-fg: #ffffff;
  --ns-control-border: rgba(23, 33, 28, 0.1);
  --ns-control-shadow: 0 6px 18px rgba(23, 33, 28, 0.14);
  --ns-dot: rgba(23, 33, 28, 0.26);
  --ns-focus: #1f6feb;
  --ns-ease: cubic-bezier(0.22, 0.61, 0.36, 1);
}
```

`--ns-items`, `--ns-gap` and `--ns-duration` are engine-managed; set them through options. Original slides receive `.neo-slider__slide`. Generated markup:

```html
<div class="neo-slider" role="region" aria-roledescription="carousel" aria-label="Carousel">
  <div class="neo-slider__stage">
    <div class="neo-slider__viewport">
      <div class="neo-slider__track"><!-- clones, slides, clones --></div>
    </div>
    <button class="neo-slider__arrow neo-slider__arrow--prev" aria-label="Previous slide">…</button>
    <button class="neo-slider__arrow neo-slider__arrow--next" aria-label="Next slide">…</button>
  </div>
  <div class="neo-slider__dots" role="group" aria-label="Slide navigation">…</div>
</div>
```

- The root takes its width from your layout. Slides stretch to equal height in the flex track.
- Default **24 px gap** balances proximity: slides read as one group while each stays distinct.
- Arrows are **44 × 44 px** targets. Dot buttons are **32 × 44 px** around an 8 px mark that grows into a 24 px pill when active.
- Root: `role="region"`, `aria-roledescription="carousel"`, accessible name from `label` or your own `aria-label` / `aria-labelledby`.
- Slides: `role="group"`, `aria-roledescription="slide"`, `aria-label="n of total"` when missing.
- Keyboard: the interactive root is focusable (`tabindex="0"`). `ArrowLeft` / `ArrowRight` move previous / next from the root, arrows or dots. Arrows are ignored inside form fields and editable content. Tab reaches every arrow and dot button.
- Autoplay pauses on focus inside the slider, while dragging, in hidden tabs, and on hover when `pauseOnHover` is on. The track is `aria-live="polite"` for manual sliders and `aria-live="off"` with autoplay.
- Clones are `aria-hidden="true"`, `inert`, removed from the tab order, and stripped of `id` values and form `name` attributes.
- `prefers-reduced-motion: reduce` makes moves instant in both script and CSS.

## Browser support and files

Current Chrome, Edge, Firefox and Safari. Needs CSS custom properties, flexbox `gap`, Pointer Events and `ResizeObserver`; targets ES2018. Internet Explorer is not supported.

Measured by `npm run size`:

| File | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| `dist/neo-slider.min.js` | 20,558 B | 6,511 B | 5,756 B |
| `dist/neo-slider.min.css` | 3,553 B | 1,220 B | 1,038 B |
| **Total** | **24,111 B** | **7,731 B** | **6,794 B** |

## Development

```bash
npm install        # installs esbuild, the only dev tool
npm run build      # writes dist/neo-slider.js, .min.js, .css, .min.css
npm run size       # prints raw, gzip and brotli sizes
npm run serve      # python3 -m http.server on http://localhost:3001
```

Sources: `src/neo-slider.js`, `src/neo-slider.css`. Demo: `index.html`, `demo/demo.css`, `demo/demo.js`. Built files live in `dist/` are committed for jsDelivr.

## License

[MIT](LICENSE) © 2026 AslamSnippets
