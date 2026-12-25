import raw from "./tour-screens.json";

type Box = { lvl: number; k: string; parent: string | null; r: number[]; rad: number };
type Screen = { w: number; h: number; l: Box[] };
type Layer = Box & { el: HTMLElement; shadow: HTMLElement; cx: number; cy: number; ox: number; px: number; py: number; n: number; key: boolean; child: boolean };
type Scene = { el: HTMLElement; base: HTMLElement; layers: Layer[]; w: number; h: number; name: string; on: boolean; loaded: boolean };
type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; open: number; v: number; key: number };

const screens = raw as unknown as Record<string, Screen>;
const base = "/landing/telas/";

// Each screen arrives open in layers, closes, lifts one card and opens again.
// ry, rx, rz: angle at rest. bg: night, blue or ice. d and m: a point on the lifted card (desktop and phone captures).
const show = [
  { name: "painel", ry: -24, rx: 9, rz: 2, bg: "night", d: [1078, 280], m: [316, 347] },
  { name: "calendario", ry: 18, rx: 15, rz: -3, bg: "ice", d: [1100, 300], m: [296, 667] },
  { name: "equipe", ry: -20, rx: 10, rz: 2, bg: "night", d: [752, 740], m: [190, 440] },
  { name: "financeiro", ry: 20, rx: 12, rz: -2, bg: "blue", d: [870, 240], m: [102, 640] },
  { name: "radar", ry: -20, rx: 10, rz: 1, bg: "night", d: [424, 440], m: [193, 313] },
  { name: "editor", ry: -20, rx: 6, rz: 1, bg: "night", d: [980, 500], m: [195, 395] },
  { name: "calculadora", ry: 22, rx: 9, rz: -2, bg: "blue", d: [1040, 360], m: [195, 173] },
  { name: "analise", ry: -20, rx: 13, rz: 2, bg: "ice", d: [1080, 500], m: [286, 245] },
  { name: "comparador", ry: 18, rx: 9, rz: -1, bg: "night", d: [980, 440], m: [283, 345] },
] as const;
const editor = show.findIndex(item => item.name === "editor");
const count = show.length + 1; // the last scene is the wall with every screen
const hold = 0.42; // share of each scene spent at rest

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;

export function startTour(tour: HTMLElement, css: Record<string, string>) {
  const part = <E extends HTMLElement>(name: string) => tour.querySelector<E>(`[data-tour="${name}"]`)!;
  const stage = part("stage"), world = part("world"), night = part("night"), blue = part("blue"), ice = part("ice"), bar = part("bar");
  const athlete = part<HTMLImageElement>("athlete");
  const captions = [...tour.querySelectorAll<HTMLElement>("[data-caption]")];
  const buttons = [...tour.querySelectorAll<HTMLButtonElement>("[data-scene]")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const events = new AbortController();
  let W = 1, H = 1, tall = false, mode = "d", scenes: Scene[] = [], wall = document.createElement("div");
  let current = -1, goal = 0, near = -1, frame = 0, last = 0, stopped = false;

  function build() {
    mode = tall ? "m" : "d";
    world.replaceChildren();
    near = -1;
    scenes = show.map(item => {
      const data = screens[`${item.name}-${mode}`];
      const el = document.createElement("div"), back = document.createElement("div");
      el.className = tall ? `${css.screen} ${css.phone}` : css.screen;
      el.style.width = data.w + "px";
      el.style.height = data.h + "px";
      back.className = css.base;
      el.append(back);
      const [x0, y0] = tall ? item.m : item.d;
      const hits = data.l.filter(({ r }) => x0 >= r[0] && x0 <= r[0] + r[2] && y0 >= r[1] && y0 <= r[1] + r[3]).sort((a, b) => a.r[2] * a.r[3] - b.r[2] * b.r[3]);
      const key = tall && item.name === "calendario" ? hits[0] : hits.find(box => box.lvl === 1);
      const layers = data.l.map((box, i): Layer => {
        const [x, y, w, h] = box.r;
        const layer = document.createElement("div"), shadow = document.createElement("i");
        layer.className = css.layer;
        Object.assign(layer.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", borderRadius: Math.min(box.rad, h / 2) + "px", backgroundPosition: `${-x}px ${-y}px`, backgroundSize: `${data.w}px ${data.h}px` });
        layer.append(shadow);
        el.append(layer);
        const parent = box.lvl === 2 ? data.l.find(other => other.k === box.parent) : undefined;
        const [bx, by, bw, bh] = parent?.r ?? box.r;
        const cx = (bx + bw / 2) / data.w - .5, cy = (by + bh / 2) / data.h - .5;
        return {
          ...box, el: layer, shadow, cx, cy,
          ox: (x + w / 2) / data.w - .5 - cx, px: x + w / 2 - bx - bw / 2, py: y + h / 2 - by - bh / 2,
          n: parent ? data.l.indexOf(parent) : i, key: box === key, child: !!key && box.lvl === 2 && box.parent === key.k,
        };
      });
      world.append(el);
      return { el, base: back, layers, w: data.w, h: data.h, name: item.name, on: false, loaded: false };
    });
    wall = document.createElement("div");
    wall.className = tall ? `${css.wall} ${css.phone}` : css.wall;
    for (const { name } of show) {
      const image = new Image();
      image.alt = "";
      image.src = `${base}${name}-${mode}t.webp`;
      wall.append(image);
    }
    world.append(wall);
  }

  function load(scene: Scene, on: boolean) {
    if (on === scene.loaded) return;
    scene.loaded = on;
    const url = (file: string) => on ? `url(${base}${scene.name}-${mode}${file}.webp)` : "none";
    scene.base.style.backgroundImage = url("a");
    for (const layer of scene.layers) layer.el.style.backgroundImage = url(layer.lvl === 1 ? "b" : "c");
  }

  // open: 0 is the assembled screen, 1 has every card floating. key: how far the main card lifts.
  function paint(scene: Scene, o: Pose) {
    const depth = tall ? .62 : 1;
    scene.el.style.transform = `translate(-50%, -50%) translate3d(${o.x}px, ${o.y}px, ${o.z}px) rotateX(${o.rx}deg) rotateY(${o.ry}deg) rotateZ(${o.rz}deg) scale(${o.s})`;
    scene.base.style.opacity = String(o.v);
    scene.base.style.transform = `translateZ(${-o.open * 150 * depth}px)`;
    for (const layer of scene.layers) {
      const side = layer.k === "S", n = layer.n % 6, lifted = layer.key || layer.child;
      const z = (side ? -60 * o.open : o.open * (90 + n * 62) * depth + (layer.lvl === 2 ? 2 + o.open * 95 * depth : 1)) + (lifted ? o.key * (tall ? 70 : 120) : 0);
      const spread = o.open * (side ? .35 : .42), scale = lifted ? 1 + o.key * (tall ? .1 : .14) : 1;
      const x = layer.cx * scene.w * spread + layer.ox * scene.w * o.open * .12 + layer.px * (scale - 1);
      const y = layer.cy * scene.h * spread + layer.py * (scale - 1);
      const tilt = layer.lvl === 2 ? 0 : o.open * (n % 2 ? 1 : -1) * (3 + n);
      layer.el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${tilt}deg) scale(${scale})`;
      layer.el.style.opacity = String(clamp(o.v * 1.5 - (1 - o.v) * n * .09));
      layer.shadow.style.opacity = String(clamp(o.open * 1.4 + (layer.key ? o.key : 0)));
    }
  }

  function draw(progress: number) {
    const position = progress * (count - 1 + hold);
    const k = clamp(Math.floor(position), 0, count - 1), next = Math.min(count - 1, k + 1), rest = position - k;
    const t = k === next ? 0 : clamp((rest - hold) / (1 - hold)), q = clamp(rest / hold);
    const now = t > .5 ? next : k;
    bar.style.transform = `scaleX(${progress})`;

    const from: string = show[k]?.bg ?? "night", to: string = show[next]?.bg ?? "night", mix = smooth((t - .3) / .4);
    const share = (name: string) => (from === name ? 1 - mix : 0) + (to === name ? mix : 0);
    blue.style.opacity = String(from === "blue" && to === "ice" ? 1 : share("blue"));
    ice.style.opacity = String(share("ice"));
    stage.classList.toggle(css.light, (t > .5 ? to : from) === "ice");
    stage.classList.toggle(css.plain, (t > .5 ? to : from) !== "night");
    night.style.transform = `scale(${1.06 + progress * .5}) translateY(${-progress * 4}%)`;
    night.style.opacity = String(k === 0 ? 1 - .2 * smooth(t) : .8);

    captions.forEach((caption, i) => {
      const v = i === k ? 1 - clamp(t / .25) : i === next ? clamp((t - .7) / .3) : 0;
      caption.style.opacity = String(v);
      caption.style.visibility = v ? "visible" : "hidden";
      caption.style.pointerEvents = v > .5 ? "auto" : "none";
      caption.style.transform = `translateY(${(i === k ? -1 : 1) * (1 - v) * 34}px)`;
    });
    if (now !== near) {
      near = now;
      scenes.forEach((scene, i) => load(scene, Math.abs(i - now) <= 1));
      buttons.forEach((button, i) => button.setAttribute("aria-current", String(i + 1 === now)));
    }

    const w = tall ? 390 : 1280, h = tall ? 700 : 800;
    const fit = tall ? Math.min(H * .475 / h, W * .68 / w) : Math.min(W * .56 / w, H * .68 / h);
    const X = tall ? 0 : W * .2, Y = tall ? -H * .105 : H * .035, soft = tall ? .8 : 1;
    scenes.forEach((scene, i) => {
      const on = i === k || (i === next && t > .12);
      if (on !== scene.on) { scene.on = on; scene.el.style.display = on ? "block" : "none"; }
      if (!on) return;
      const a = show[i], sign = Math.sign(a.ry);
      if (i === k) {
        const open = smooth(t / .62), go = smooth((t - .32) / .55);
        paint(scene, { x: X - sign * go * W * .5, y: Y - go * H * .1, z: go * 620, rx: a.rx * soft - q * 2 + open * 12, ry: a.ry * soft * (1 - q * .35) - sign * open * 20, rz: a.rz, s: fit * (k === 0 ? .96 : 1), open, v: 1 - smooth((t - .34) / .18), key: (k === 0 ? .55 : 1) * smooth((q - .08) / .4) * (1 - open) });
      } else {
        const c = easeOut((t - .2) / .8);
        paint(scene, { x: X + sign * (1 - c) * W * .42, y: Y + (1 - c) * H * .22, z: -(1 - c) * 900, rx: a.rx * soft + (1 - c) * 28, ry: a.ry * soft + sign * (1 - c) * 34, rz: a.rz, s: fit, open: 1 - smooth((t - .45) / .55), v: smooth((t - .46) / .2), key: 0 });
      }
    });

    // The athlete runs past at the start and jumps out of the artwork in the editor.
    const ih = athlete.naturalHeight || 813, iw = athlete.naturalWidth || 473;
    let v = 0, x = 0, y = 0, scale = 1;
    if (k === 0) {
      const go = smooth(t / .6);
      scale = (tall ? H * .46 : H * .84) / ih * (1 + go * 1.1);
      x = (tall ? W * .77 : W * .84) - go * W * (tall ? .55 : .5);
      y = (tall ? H * .4 : H * .56) + go * H * .12 - Math.sin(q * 3) * 4;
      v = 1 - smooth((t - .3) / .28);
    } else if (k === editor) {
      const go = smooth((q - .12) / .5) * (1 - smooth(t / .35));
      scale = (tall ? H * .4 : H * .76) / ih * (.62 + .38 * go);
      x = (tall ? W * .7 : W * .83) - (1 - go) * W * (tall ? .12 : .1);
      y = tall ? H * .4 : H * .56;
      v = smooth((q - .1) / .18) * (1 - smooth(t / .3));
    }
    athlete.style.opacity = String(v);
    athlete.style.visibility = v ? "visible" : "hidden";
    athlete.style.transform = `translate(${x - iw / 2}px, ${y - ih / 2}px) scale(${scale})`;

    const all = k === count - 1 ? 1 : next === count - 1 ? t : 0;
    wall.style.display = all > .05 ? "grid" : "none";
    if (all > .05) {
      const go = easeOut((all - .1) / .9), turn = k === count - 1 ? q : 0;
      wall.style.transform = `translate(-50%, -50%) translate3d(${tall ? W * .04 : W * .27}px, ${tall ? -H * .15 : H * .02}px, ${-(1 - go) * 700}px) rotateX(${lerp(60, tall ? 34 : 38, go)}deg) rotateZ(${lerp(-50, -24 + turn * 5, go)}deg) scale(${tall ? Math.min(W / 390, H / 760) : Math.min(W / 1280, H / 760) * .95})`;
      [...wall.children].forEach((image, i) => {
        const e = smooth(all * 1.7 - i * .075);
        (image as HTMLElement).style.opacity = String(e);
        (image as HTMLElement).style.transform = `translateZ(${(1 - e) * (500 + i * 60) + (i % 3 === 1 ? 60 * go : 0)}px)`;
      });
    }
  }

  const range = () => tour.offsetHeight - H;
  const read = () => { goal = clamp(-tour.getBoundingClientRect().top / range()); };
  // The first frame can carry a time earlier than the scroll event, so the step never goes below zero.
  const tick = (time: number) => {
    frame = 0;
    const step = clamp((time - last) / 1000, .004, .05);
    last = time;
    current = clamp(calm ? goal : lerp(current, goal, 1 - Math.exp(-step * 7)));
    if (Math.abs(current - goal) < .00005) current = goal;
    draw(current);
    if (current !== goal) frame = requestAnimationFrame(tick);
  };
  addEventListener("scroll", () => {
    read();
    if (!frame && current !== goal) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }, { passive: true, signal: events.signal });
  buttons.forEach((button, i) => button.addEventListener("click", () => {
    const top = tour.getBoundingClientRect().top + scrollY + (i + 1 + hold * .7) / (count - 1 + hold) * range();
    scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  }, { signal: events.signal }));

  const resize = new ResizeObserver(() => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (W / H < 1 !== tall || !scenes.length) { tall = W / H < 1; build(); }
    read();
    if (current < 0) current = goal;
    draw(current);
  });
  resize.observe(stage);

  // Fetches the other screens one by one, so none appears blank.
  const files = show.flatMap(({ name }) => ["a", "b", "c"].map(file => [name, file]));
  const preload = () => {
    const item = files.shift();
    if (!item || stopped) return;
    const image = new Image();
    image.onload = image.onerror = preload;
    image.src = `${base}${item[0]}-${mode}${item[1]}.webp`;
  };
  const wait = setTimeout(preload, 800);

  return () => {
    stopped = true;
    clearTimeout(wait);
    events.abort();
    resize.disconnect();
    cancelAnimationFrame(frame);
    world.replaceChildren();
  };
}
