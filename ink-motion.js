// The brand link stays in the tab order. Only the artwork inside it moves.
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const svg = (markup) => {
    const template = document.createElement("template");
    template.innerHTML = markup.trim();
    return template.content.firstElementChild;
  };
  const mark =
    svg(`<svg class="inkMark" viewBox="0 0 120 120" overflow="visible" aria-hidden="true" pointer-events="none">
    <g class="inkBody">
      <path fill="#2449ff" d="M113.87 64.76Q123.33 74.62 110.44 78.27L106.54 79.37Q99 81.5 104.49 91.58L111.92 105.22Q116.7 114 107.21 109.92L91.4 103.12Q79.5 98 75.07 106.56L73 110.57Q65.67 124.75 57.22 114.01L55.04 111.23Q49.73 104.48 42 108.22L38.82 109.76Q26.52 115.72 26.01 102.06L25.87 98.53Q25.55 89.95 17.1 88.43L13.62 87.81Q0.17 85.4 7.78 74.05L9.74 71.11Q14.52 63.98 8.58 57.78L6.13 55.24Q-3.33 45.38 9.49 40.67L12.81 39.45Q20.87 36.49 19.7 27.98L19.22 24.48Q17.36 10.94 30.5 14.67L33.9 15.64Q42.16 17.98 46.22 10.41L47.88 7.3Q54.33 -4.75 62.78 5.99L64.96 8.77Q70.27 15.52 78 11.78L81.18 10.24Q93.48 4.28 93.99 17.94L94.13 21.47Q94.45 30.05 102.9 31.57L106.38 32.19Q119.83 34.6 112.22 45.95L110.26 48.89Q105.48 56.02 111.42 62.22Z"/>
      <g transform="rotate(-12 59.1 58.4)">
        <g class="inkEyes">
          <ellipse cx="40.7" cy="58.4" rx="16.4" ry="24.4" fill="#fff"/>
          <ellipse cx="77.5" cy="58.4" rx="16.4" ry="24.4" fill="#fff"/>
          <g class="inkPupils" fill="#0c1225">
            <ellipse cx="40.7" cy="58.4" rx="9.5" ry="14.8"/>
            <ellipse cx="77.5" cy="58.4" rx="9.5" ry="14.8"/>
          </g>
        </g>
        <path class="inkSmile" display="none" d="M28 63 Q40.7 38 53 63 M65 63 Q77.5 38 90 63"
          stroke="#fffdf7" stroke-width="9" fill="none" stroke-linecap="round"/>
      </g>
    </g>
  </svg>`);
  const body = mark.querySelector(".inkBody"),
    eyes = mark.querySelector(".inkEyes"),
    pupils = mark.querySelector(".inkPupils"),
    smile = mark.querySelector(".inkSmile");

  // The lens and fur stay in the original artwork. Model just the two curved
  // eyes in the coordinate system of ink-review.webp, behind the lens rim.
  function prepareHero(figure) {
    const surface =
      svg(`<svg class="heroEyes" viewBox="0 0 1536 1024" aria-hidden="true" pointer-events="none" opacity="0">
      <defs>
        <radialGradient id="inkPearl" cx=".32" cy=".25" r=".79">
          <stop stop-color="#fffaf9"/><stop offset=".36" stop-color="#eee8e9"/>
          <stop offset=".7" stop-color="#d4cace"/><stop offset=".88" stop-color="#b4adc5"/>
          <stop offset=".96" stop-color="#8883a7"/><stop offset="1" stop-color="#56537d"/>
        </radialGradient>
        <radialGradient id="inkGlass" cx=".34" cy=".31" r=".7">
          <stop stop-color="#19161a"/><stop offset=".44" stop-color="#070609"/>
          <stop offset=".7" stop-color="#0b0a0e"/><stop offset="1" stop-color="#252225"/>
        </radialGradient>
        <radialGradient id="inkEdge">
          <stop offset=".72" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </radialGradient>
        <mask id="inkSocket" maskUnits="userSpaceOnUse" x="725" y="260" width="302" height="240">
          <g fill="url(#inkEdge)">
            <ellipse rx="58" ry="72" transform="translate(786 371) rotate(-17)"/>
            <ellipse rx="54" ry="74" transform="translate(953 419) rotate(-16)"/>
          </g>
        </mask>
        <g id="inkIris">
          <ellipse cy="2" rx="44" ry="55" fill="#44233e" opacity=".095"/>
          <ellipse rx="42" ry="52" fill="url(#inkGlass)" stroke="#150f16" stroke-width="1.5"/>
          <ellipse cx="7" cy="30" rx="27" ry="18" fill="#baa7ad" opacity=".036"/>
        </g>
      </defs>
      <g fill="url(#inkPearl)" mask="url(#inkSocket)">
        <path d="M769 418 C729 390 718 314 753 255 C785 198 846 183 889 219 C937 256 940 326 906 385 Q874 435 824 434 Q798 421 769 418Z"/>
        <path d="M935 466 C890 421 910 337 954 293 C1003 242 1075 238 1112 281 C1156 330 1135 409 1082 455 C1039 494 975 502 935 466Z"/>
      </g>
      <g class="inkLens"><use href="#inkIris"/><ellipse fill="white" rx="7" ry="9" transform="translate(-15 -30) rotate(29)"/></g>
      <g class="inkLens"><use href="#inkIris"/><ellipse fill="white" rx="7" ry="9" transform="translate(-15 -30) rotate(29)"/></g>
    </svg>`);
    const lenses = surface.querySelectorAll(".inkLens");
    const image = figure.querySelector("img");
    image.addEventListener("load", request, { once: true });
    figure.appendChild(surface);
    return { surface, lenses, image };
  }

  const transform = (node, value) => node.setAttribute("transform", value);
  const unit = (x, y, depth) => {
    const length = Math.hypot(x, y, depth);
    return [x / length, y / length];
  };
  let hero,
    point = null,
    raf = 0,
    last = 0,
    blinkTimer,
    touchTimer;
  let blink = -Infinity,
    jump = -Infinity,
    peek = -Infinity,
    inspect = -Infinity;
  let x = 3.3,
    y = 4.3,
    turn = 0,
    hx = -0.88,
    hy = 0.75;
  const request = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  };

  function blinkLater() {
    clearTimeout(blinkTimer);
    if (reduced.matches || document.hidden) return;
    blinkTimer = setTimeout(
      () => {
        if (
          mark.getBoundingClientRect().bottom > 0 &&
          performance.now() - jump > 920
        ) {
          blink = performance.now();
          request();
        }
        blinkLater();
      },
      3100 + Math.random() * 2600,
    );
  }

  function mount() {
    const logo = document.querySelector(".brand");
    if (!logo) return;
    logo.firstElementChild.replaceWith(mark);
    const figure = document.querySelector(".heroFigure");
    hero = figure ? prepareHero(figure) : null;
    inspect = -Infinity;
    hx = -0.88;
    hy = 0.75;
    logo.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch" || reduced.matches) return;
      peek = performance.now();
      request();
    });
    logo.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      blink = peek = -Infinity;
      jump = performance.now();
      request();
    });
    document.querySelector(".inspectHero")?.addEventListener("click", () => {
      inspect = performance.now();
      request();
    });
    request();
  }

  // Each arc has a contact squash and a ballistic flight. Only the icon
  // springs upwards, so the wordmark and the clickable area never shift.
  function pose(elapsed) {
    if (elapsed < 90) return [0, Math.sin(((elapsed / 90) * Math.PI) / 2)];
    for (const [end, duration, height, squash] of [
      [460, 370, 37, 1],
      [675, 215, 13, 0.64],
      [805, 130, 4, 0.32],
    ]) {
      if (elapsed < end) {
        const t = 1 - (end - elapsed) / duration;
        return [
          4 * height * t * (1 - t),
          squash *
            (Math.max(0, 1 - 6 * t) +
              0.62 * Math.max(0, 6 * t - 5) -
              0.39 * Math.sin(Math.PI * t)),
        ];
      }
    }
    return [0, 0.2 * Math.max(0, 1 - (elapsed - 805) / 70)];
  }

  function frame(now) {
    raf = 0;
    const quiet = reduced.matches,
      dt = Math.min(50, Math.max(1, now - last));
    last = now;
    const heroBox =
      hero && (point || now - inspect < 730 || hx !== -0.88 || hy !== 0.75)
        ? hero.surface.getBoundingClientRect()
        : null;
    let again = false;
    function approach(a, b, speed = 48) {
      if (quiet || Math.abs(a - b) < 0.002) return b;
      again = true;
      return b + (a - b) * Math.exp(-dt / speed);
    }
    let tx = 3.3,
      ty = 4.3,
      tilt = 0;
    if (point && !quiet) {
      const r = mark.getBoundingClientRect(),
        dx = point.x - r.x - r.width / 2,
        dy = point.y - r.y - r.height / 2;
      // Convert the pointer into the tilted face's frame. Leave an unbroken
      // outline of white even at the extremes of the pupil's travel.
      const [u, v] = unit(
        dx * 0.978 - dy * 0.208,
        (dx * 0.208 + dy * 0.978) * 0.74,
        r.width * 0.49,
      );
      tx = u * 5.65;
      ty = v * 8.05;
      tilt = 6 * u + 3 * v;
    }
    x = approach(x, tx);
    y = approach(y, ty);
    turn = approach(turn, tilt, 83);
    const t = Math.max(0, now - jump),
      hover = Math.max(0, now - peek),
      b = Math.max(0, now - blink);
    const laughing = t > (quiet ? -1 : 72) && t < (quiet ? 430 : 628);
    if (t < (quiet ? 435 : 875) || (!quiet && (b < 185 || hover < 480)))
      again = true;
    const [lift, squash] = quiet ? [0, 0] : pose(t);
    const spring =
      quiet || hover >= 480
        ? 0
        : Math.sin((hover / 480) * Math.PI) *
          Math.sin((hover / 480) * Math.PI * 2);
    const close = quiet
      ? 1
      : Math.max(0.075, 1 - Math.sin(Math.min(1, b / 185) * Math.PI) ** 2);
    transform(
      body,
      `translate(60 ${60 - lift - 6 * spring + 9 * squash}) rotate(${turn - 12 * spring - 0.29 * lift}) scale(${1 + 0.135 * squash + 0.07 * spring} ${1 - 0.17 * squash + 0.07 * spring}) translate(-60 -60)`,
    );
    eyes.setAttribute("display", laughing ? "none" : "inline");
    smile.setAttribute("display", laughing ? "inline" : "none");
    transform(
      eyes,
      `translate(${(x - 3.3) * 0.28} ${58.4 + (y - 4.3) * 0.23}) scale(1 ${close}) translate(0 -58.4)`,
    );
    transform(pupils, `translate(${x} ${y})`);
    if (heroBox) {
      const { surface, lenses } = hero;
      const r = heroBox;
      const scanning = !quiet && now - inspect < 730;
      const awake =
        !quiet &&
        hero.image.naturalWidth > 0 &&
        (point || scanning) &&
        r.bottom > 0 &&
        r.top < innerHeight &&
        r.width > 0;
      if (scanning) again = true;
      let u = -0.88,
        v = 0.75;
      if (awake) {
        const px = scanning ? 765 : ((point.x - r.left) * 1536) / r.width;
        const py = scanning ? 606 : ((point.y - r.top) * 1024) / r.height;
        [u, v] = unit(px - 926, (py - 344) * 0.86, 134);
      }
      hx = approach(hx, u, 58);
      hy = approach(hy, v, 58);
      // Hand back to the original only after the irises have returned.
      // Cross-fading while they travel would expose a second pair of pupils.
      surface.setAttribute("opacity", awake || hx !== u || hy !== v ? 1 : 0);
      // The iris foreshortens towards the edge. Its glint stays on the
      // upper left, aligned with the studio light on the magnifying glass.
      for (const [i, lens] of lenses.entries()) {
        const cx = i ? 1022 : 831,
          cy = i ? 370 : 319;
        const dx = hx * (i ? 63 : 49) - hy * 7 + (i ? -4 : 3),
          dy = hy * 61 - hx * (i ? 10 : 5);
        transform(lens, `translate(${cx + dx} ${cy + dy})`);
        transform(
          lens.firstElementChild,
          `rotate(${hx * hy * 31}) scale(${1.05 - 0.16 * hx * hx} ${1.04 - 0.11 * hy * hy})`,
        );
      }
    }
    if (again) request();
  }

  function reset() {
    clearTimeout(touchTimer);
    point = null;
    request();
  }
  function track(e) {
    if (reduced.matches || !e.isPrimary) return;
    clearTimeout(touchTimer);
    point = { x: e.clientX, y: e.clientY };
    if (e.pointerType === "touch") touchTimer = setTimeout(reset, 1300);
    request();
  }
  document.addEventListener("pointermove", track, { passive: true });
  document.addEventListener("pointerdown", track, { passive: true });
  document.documentElement.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") reset();
  });
  document.addEventListener("pointercancel", reset);
  window.addEventListener("blur", reset);
  window.addEventListener("resize", request);
  window.addEventListener(
    "scroll",
    () => {
      if (point) request();
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      point = null;
    } else request();
    blinkLater();
  });
  reduced.addEventListener("change", () => {
    blink = jump = peek = inspect = -Infinity;
    reset();
    blinkLater();
  });
  // The workbench re-creates its header on navigation. Reuse the live SVG
  // and the single animation clock across views, including a click to #home.
  const header = document.querySelector("#head");
  if (header) new MutationObserver(mount).observe(header, { childList: true });
  if (!reduced.matches) peek = performance.now();
  mount();
  blinkLater();
})();
