import type { Actor, CartoonPlan, Mood, Prop } from "@/lib/cartoon-script";

const ink = "#242347",
  milk = "#fffdf2",
  snow = "#ffffff",
  red = "#f05350",
  gold = "#ffbd29",
  orange = "#ff8638",
  teal = "#008779",
  mint = "#56d4b1",
  blue = "#3476db",
  sky = "#8dd7f4",
  lilac = "#9662cd",
  pink = "#ff87a0",
  brown = "#9f5132",
  navy = "#27448a",
  leaf = "#43ae61";
const palette = [ink, milk, red, orange, gold, leaf, teal, blue, lilac, pink, brown, "#a7b4cf"];
const tau = 2 * Math.PI;
const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
const ease = (v: number) => {
  const u = clamp(v);
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fur: Record<Actor, string> = {
  fox: "#fa8139",
  panda: milk,
  cat: "#ffc165",
  dog: "#d89c5d",
  rabbit: "#fff8ee",
  penguin: navy,
  bear: "#bf7956",
  frog: mint,
  person: "#d28a64",
};
const coats = [teal, red, blue, lilac, "#ec6536", "#297eab", "#e85480", navy];

class Art {
  constructor(
    readonly c: CanvasRenderingContext2D,
    readonly phase = 0,
  ) {}
  group(x: number, y: number, scale: number, deg: number, fn: () => void, sy = scale) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate((deg * Math.PI) / 180);
    c.scale(scale, sy);
    fn();
    c.restore();
  }
  finish(fill: string, stroke?: string, w = 2.7) {
    const c = this.c;
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke();
    }
  }
  oval(x: number, y: number, w: number, h: number, color: string, stroke?: string, lw?: number) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.01, w), Math.max(0.01, h), 0, 0, tau);
    this.finish(color, stroke, lw);
  }
  box(x: number, y: number, w: number, h: number, r: number, color: string, stroke?: string, lw?: number) {
    const c = this.c;
    c.beginPath();
    const cr = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + cr, y);
    c.arcTo(x + w, y, x + w, y + h, cr);
    c.arcTo(x + w, y + h, x, y + h, cr);
    c.arcTo(x, y + h, x, y, cr);
    c.arcTo(x, y, x + w, y, cr);
    c.closePath();
    this.finish(color, stroke, lw);
  }
  path(points: number[], color: string, stroke?: string, w = 2.7) {
    const c = this.c;
    c.beginPath();
    c.moveTo(points[0]!, points[1]!);
    for (let i = 2; i < points.length - 1; i += 2) c.lineTo(points[i]!, points[i + 1]!);
    if (color) c.closePath();
    this.finish(color, stroke, w);
  }
  line(color: string, w: number, ...points: number[]) {
    this.path(points, "", color, w);
  }
  curve(color: string, w: number, x: number, y: number, a: number, b: number, x2: number, y2: number, fill = "") {
    const c = this.c;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(a, b, x2, y2);
    this.finish(fill, color, w);
  }
  star(x: number, y: number, s: number, hue: string, arms = 4) {
    const p: number[] = [];
    for (let i = 0; i < arms * 2; i++) {
      const r = i % 2 ? s * 0.37 : s;
      p.push(x + r * Math.sin((i * Math.PI) / arms), y - r * Math.cos((i * Math.PI) / arms));
    }
    this.path(p, hue);
  }
  text(word: string, x: number, y: number, pixels: number, color: string, max = 100) {
    const c = this.c;
    c.font = "900 " + pixels + "px system-ui, sans-serif";
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(word, x, y, max);
  }
  wheels() {
    for (const x of [-18, 18]) {
      this.oval(x, 15, 8, 8, ink);
      this.oval(x, 15, 3, 3, milk);
    }
  }
  thing(item: Prop, x: number, y: number, s: number, r: number, p: CartoonPlan) {
    if (item === "none") return;
    this.group(x, y, s, r, () => {
      switch (item) {
        case "custom":
          for (const [kind, index, a, b, d, e, ...rest] of p.stamp ?? []) {
            const col = palette[index!] ?? teal;
            this.group(-30, -30, 0.6, 0, () => {
              if (kind === 0) this.oval(a!, b!, Math.min(d!, 49), Math.min(e!, 49), col, ink, 2.4);
              if (kind === 1) this.box(a!, b!, Math.min(100 - a!, d!), Math.min(100 - b!, e!), 4, col, ink, 2.4);
              if (kind === 2) this.path([a!, b!, d!, e!, ...rest], col, ink, 2.4);
              if (kind === 3 || kind === 4) {
                const rx = Math.min(d!, 49),
                  ry = Math.min(e!, 49);
                this.oval(a!, b!, rx, ry, "", ink, 7);
                this.oval(a!, b!, rx, ry, "", col, 3);
                if (kind === 3) {
                  for (let i = 0; i < 8; i++) {
                    const f = this.phase * 2 + (i * tau) / 8;
                    this.line(navy, 1.7, a!, b!, a! + rx * Math.cos(f), b! + ry * Math.sin(f));
                  }
                  this.oval(a!, b!, 5, 5, gold, ink, 2);
                }
              }
            });
          }
          break;
        case "ball":
          this.oval(0, 0, 22, 22, gold, ink);
          this.curve(red, 7, -17, -10, -4, 8, 18, 8);
          this.curve(milk, 6, 8, -17, -8, -5, -9, 15);
          this.oval(-9, -9, 3, 3, snow);
          break;
        case "apple":
        case "orange":
          this.oval(0, 2, 21, 20, item === "apple" ? red : orange, ink);
          this.line(brown, 4, 0, -18, 1, -25);
          this.oval(9, -23, 9, 4, leaf, ink, 1.5);
          this.oval(-9, -5, 4, 6, "#ffffff96");
          break;
        case "carrot":
          this.path([-14, -15, 14, -15, -4, 27], orange, ink);
          this.line(leaf, 6, -8, -25, 1, -15, 2, -30, 3, -16, 12, -25);
          this.line(brown, 2, -9, -5, -2, -5);
          break;
        case "banana":
          this.curve(ink, 17, -21, -1, 3, 32, 19, -20);
          this.curve(gold, 12, -21, -1, 3, 32, 19, -20);
          this.line(brown, 5, 19, -20, 21, -25);
          break;
        case "meal":
          this.oval(0, 6, 34, 14, sky, ink);
          this.oval(0, 3, 33, 13, milk, ink);
          if (/\b(?:parathas?|rotis?|chapatis?|dosa\w*)\b/i.test(p.phrase)) {
            for (let i = 0; i < 3; i++) this.oval(-3, -3 * i, 22, 10, gold, brown, 1.6);
            for (const x of [-14, -7, 2, 9]) this.oval(x, -6 + Math.sin(x) * 4, 2, 1.2, brown);
          } else {
            this.oval(0, -2, 23, 10, /rice/i.test(p.phrase) ? milk : gold, orange, 1.7);
            for (let i = 0; i < 21; i++)
              this.oval(18 * Math.sin(31 * i), -3 + 6 * Math.cos(18 * i), 2.4, 2, [leaf, orange, milk][i % 3]!);
            if (/\beggs?\b/i.test(p.phrase)) {
              this.oval(0, -6, 17, 9, snow, ink, 1.4);
              this.oval(1, -7, 7, 5, gold);
            }
          }
          break;
        case "sandwich":
          this.box(-26, -18, 52, 35, 16, orange, ink);
          this.box(-27, -5, 54, 14, 6, brown, ink);
          this.line(leaf, 6, -26, -2, -17, -6, -4, 0, 6, -6, 17, -1, 26, -4);
          for (const a of [-13, 0, 13]) this.oval(a, -11, 2, 1, milk);
          break;
        case "icecream":
          this.path([-16, -4, 16, -4, 0, 32], gold, ink);
          this.line(brown, 2, -10, 4, 6, 13);
          this.oval(0, -12, 19, 18, pink, ink);
          this.oval(-6, -19, 7, 3, milk);
          this.oval(4, -29, 5, 5, red, ink, 1.7);
          break;
        case "pizza":
          this.path([-24, -16, 24, -16, 0, 27], gold, ink);
          this.line(brown, 8, -23, -16, 24, -16);
          for (const [a, b] of [
            [-9, -6],
            [8, -6],
            [0, 7],
          ] as const)
            this.oval(a, b, 5, 5, red);
          break;
        case "cake":
          this.box(-25, -10, 50, 29, 6, orange, ink);
          this.line(milk, 5, -22, 6, 22, 6);
          this.box(-26, -13, 52, 13, 5, pink, ink);
          for (const a of [-13, 0, 13]) {
            this.line(blue, 4, a, -14, a, -23);
            this.oval(a, -27, 3, 5, gold);
          }
          break;
        case "cup":
          this.oval(16, 0, 12, 10, milk, ink);
          this.oval(16, 0, 7, 5, sky);
          this.box(-19, -14, 36, 35, 9, red, ink);
          this.oval(-1, -13, 18, 6, brown, ink);
          this.oval(-1, 4, 7, 7, milk);
          this.curve(milk, 3, 0, -21, -7, -25, 0, -31);
          break;
        case "umbrella":
          this.curve(ink, 4, 0, -5, -1, 50, 12, 23);
          this.curve(ink, 3, -35, -2, 0, -58, 35, -2, red);
          this.curve(ink, 2, -13, -2, 0, -58, 13, -2, gold);
          this.line(ink, 3, -35, -2, 35, -2);
          break;
        case "gift":
        case "box":
        case "bag":
        case "camera":
          if (item === "bag") this.oval(0, -15, 10, 11, "", ink, 4);
          this.box(
            -25,
            -16,
            50,
            36,
            5,
            item === "bag" ? brown : item === "camera" ? navy : item === "gift" ? pink : "#eeb471",
            ink,
          );
          if (item === "gift") {
            this.line(gold, 8, 0, -15, 0, 18);
            this.line(gold, 6, -23, -8, 23, -8);
            this.path([0, -16, -14, -23, -12, -30, 0, -19, 12, -30, 14, -23], gold, ink);
          }
          if (item === "box") {
            this.line(brown, 5, 0, -15, 0, 1);
            this.box(4, 7, 14, 7, 1, milk);
          }
          if (item === "bag") {
            this.box(-18, -3, 36, 17, 4, orange, ink);
            this.line(gold, 4, 0, -3, 0, 3);
          }
          if (item === "camera") {
            this.oval(0, 2, 14, 14, milk, ink);
            this.oval(0, 2, 9, 9, blue, ink);
            this.box(10, -21, 10, 5, 1, red);
          }
          break;
        case "book":
          this.path(
            [-30, -20, -8, -18, 0, -14, 10, -18, 30, -20, 30, 18, 10, 20, 0, 24, -10, 20, -30, 18],
            milk,
            ink,
          );
          this.line(blue, 5, -29, 18, -12, 19, 0, 24, 12, 19, 29, 18);
          this.line(brown, 2, 0, -13, 0, 21);
          for (let a = -8; a < 13; a += 7) {
            this.line("#8993b9", 2, -23, a, -7, a + 2);
            this.line("#8993b9", 2, 8, a + 2, 23, a);
          }
          break;
        case "paper":
          this.box(-18, -24, 36, 48, 4, milk, ink);
          for (let a = -13; a <= 10; a += 8) this.line(blue, 3, -10, a, 9, a);
          this.line(teal, 4, 1, 14, 7, 18, 18, 6);
          break;
        case "pencil":
          this.path([-6, -25, 6, -25, 6, 14, 0, 27, -6, 14], gold, ink);
          this.line(red, 8, -4, -23, 4, -23);
          this.line(ink, 4, -1, 23, 1, 23);
          break;
        case "phone":
          this.box(-15, -26, 30, 52, 6, ink, ink);
          this.box(-12, -20, 24, 35, 2, sky);
          this.oval(0, 21, 3, 3, milk);
          this.box(-9, -12, 17, 8, 3, milk);
          break;
        case "laptop":
          this.box(-30, -22, 60, 39, 5, navy, ink);
          this.oval(0, -2, 7, 7, milk);
          this.box(-36, 15, 72, 7, 3, "#b6c4da", ink, 2);
          break;
        case "heart":
          this.curve(red, 22, -14, -7, -15, 0, 0, 14);
          this.curve(red, 22, 14, -7, 15, 0, 0, 14);
          this.oval(-13, -8, 5, 3, "#ffb4b6");
          break;
        case "money":
        case "clock":
          this.oval(0, 0, 24, 24, item === "money" ? gold : milk, ink);
          if (item === "clock") {
            this.line(ink, 4, 0, -16, 0, 0, 11, 6);
            this.oval(0, 0, 3, 3, red);
            for (const a of [-1, 1]) this.line(red, 5, a * 11, -23, a * 18, -17);
          } else this.text("₹", 0, 2, 31, brown);
          break;
        case "key":
          this.oval(-11, -7, 13, 13, gold, ink);
          this.oval(-12, -7, 5, 5, milk, ink);
          this.line(brown, 10, -2, 0, 20, 18, 23, 13);
          this.line(gold, 6, -3, 0, 20, 18, 23, 13);
          break;
        case "letter":
        case "ticket":
          this.box(-27, -15, 54, 30, 4, item === "ticket" ? gold : milk, ink);
          if (item === "ticket") {
            this.line(red, 3, -20, -8, -20, 10);
            this.star(4, 0, 12, milk, 5);
          } else this.line(blue, 3, -25, -12, 0, 6, 25, -12);
          break;
        case "fish":
          this.path([-12, 0, -29, -16, -29, 16], orange, ink);
          this.oval(2, 0, 22, 14, sky, ink);
          this.oval(13, -3, 4, 4, ink);
          break;
        case "flower":
          this.line(teal, 5, 0, 28, 0, -4);
          this.oval(9, 16, 11, 5, leaf);
          for (let i = 0; i < 6; i++)
            this.oval(14 * Math.cos((tau * i) / 6), -8 + 14 * Math.sin((tau * i) / 6), 9, 9, pink);
          this.oval(0, -8, 10, 10, gold, brown, 2);
          break;
        case "tree":
          this.box(-5, 2, 10, 30, 3, brown);
          this.oval(0, -8, 24, 25, leaf);
          this.oval(-15, 3, 14, 12, teal);
          this.oval(12, -15, 11, 10, mint);
          break;
        case "balloon":
          this.curve(ink, 2, 0, 12, -12, 24, 0, 36);
          this.oval(0, -8, 19, 24, red, ink);
          this.oval(-8, -17, 4, 8, milk);
          break;
        case "kite":
          this.path([0, -29, 23, -5, 0, 22, -23, -5], red, ink);
          this.path([0, -29, 0, -5, -23, -5], gold);
          this.path([0, 22, 0, -5, 22, -5], gold);
          this.line(ink, 2, 0, 22, 9, 28, 0, 34);
          break;
        case "star":
          this.star(0, 0, 32, gold, 5);
          break;
        case "moon":
        case "sun":
        case "lightbulb":
          if (item === "sun") this.star(0, 0, 33, orange, 12);
          if (item === "lightbulb") this.box(-10, 9, 20, 20, 4, ink);
          this.oval(0, -3, 21, 21, item === "moon" ? sky : gold, ink);
          this.oval(-8, -10, 5, 6, milk);
          if (item === "moon") {
            this.oval(10, -5, 5, 4, blue);
            this.oval(-5, 9, 3, 3, blue);
          }
          break;
        case "shoe":
          this.path([-23, -18, 1, -18, 4, -5, 25, 5, 28, 17, -26, 17], red, ink);
          this.line(milk, 6, -23, 12, 24, 12);
          this.line(milk, 3, -2, -3, 7, -10);
          break;
        case "hat":
          this.oval(-5, 0, 20, 18, red, ink);
          this.box(-25, 4, 54, 9, 4, gold, ink);
          break;
        case "glasses":
          this.line(ink, 4, -25, -6, 25, -6);
          for (const a of [-1, 1]) this.oval(13 * a, 2, 12, 12, navy, ink);
          break;
        case "flag":
          this.line(ink, 5, -15, -26, -15, 29);
          this.path([-14, -26, 24, -21, -14, 1], red, ink);
          break;
        case "trophy":
          for (const a of [-1, 1]) this.oval(a * 16, -11, 11, 10, "", brown, 5);
          this.line(orange, 10, 0, 2, 0, 18);
          this.box(-20, -23, 40, 31, 12, gold, ink);
          this.star(0, -9, 10, milk, 5);
          this.box(-17, 17, 34, 8, 3, ink);
          break;
        case "car":
        case "train":
        case "bus":
          this.box(
            -30,
            item === "car" ? -15 : -23,
            60,
            item === "car" ? 29 : 37,
            8,
            item === "bus" ? gold : item === "train" ? blue : red,
            ink,
          );
          for (let a = 0; a < 3; a++)
            this.box(-25 + 18 * a, item === "car" ? -10 : -16, 14, item === "car" ? 9 : 16, 2, milk);
          this.wheels();
          break;
        case "plane":
          this.path(
            [
              -30, -12, -23, -12, -13, -5, -3, -6, -15, -23, -6, -23, 10, -6, 29, -4, 32, 3, 12, 6, -3, 23, -11,
              23, -4, 6, -25, 5,
            ],
            milk,
            navy,
          );
          break;
        case "rocket":
          this.path([-14, 9, -22, 23, 0, 17, 22, 23, 14, 8], red, ink);
          this.path([-8, 12, 0, 36, 8, 12], gold);
          this.path([-13, 15, -13, -10, 0, -32, 13, -10, 13, 15], milk, ink);
          this.oval(0, -4, 7, 7, sky, navy);
          break;
        case "boat":
          this.path([-33, 3, 33, 3, 23, 20, -19, 20], orange, ink);
          this.path([-3, 0, -3, -31, 25, 0], milk, navy);
          break;
        case "bicycle":
          for (const a of [-1, 1]) this.oval(21 * a, 9, 14, 14, "", ink, 4);
          this.line(teal, 4, -21, 9, 0, 9, 17, -10, -9, -10, -21, 9, -8, -10, 0, 9);
          this.line(ink, 3, 21, 9, 12, -20, 21, -20);
          break;
        case "cloud":
          this.box(-31, -3, 62, 18, 9, milk);
          this.oval(-7, -5, 16, 14, milk);
          this.oval(12, -2, 12, 11, milk);
          break;
        case "puddle":
          this.oval(0, 0, 42, 10, blue);
          this.oval(0, -2, 35, 7, sky);
          this.oval(-14, -3, 11, 2, milk);
          break;
        case "table":
          this.box(-38, -20, 76, 10, 3, brown, ink);
          for (const a of [-1, 1]) this.line(brown, 6, a * 30, -10, a * 30, 24);
          break;
        case "door":
          this.box(-20, -31, 40, 62, 2, brown, ink);
          this.box(-15, -24, 30, 26, 2, orange);
          this.oval(11, 5, 3, 3, gold);
          break;
        case "guitar":
          this.oval(-9, 10, 15, 16, orange, ink);
          this.oval(1, -2, 13, 12, orange, ink);
          this.line(brown, 8, 0, 0, 21, -24);
          this.oval(-4, 5, 6, 6, ink);
          break;
        case "mic":
          this.line(ink, 10, -12, 23, 4, 0);
          this.oval(8, -9, 14, 15, navy, ink);
          this.line(milk, 3, -2, -10, 12, -2);
          break;
        case "cricket":
          this.box(-10, -30, 20, 46, 3, "#efbf76", ink);
          this.line(navy, 8, 0, 15, 0, 31);
          this.box(-9, 0, 18, 9, 1, red);
          break;
        case "mountain":
          this.path([-37, 22, 0, -29, 37, 22], teal, ink);
          this.path([-14, -10, 0, -27, 15, -9, 5, -13, -3, -7], snow);
          break;
      }
    });
  }

  background(p: CartoonPlan, t: number) {
    const c = this.c,
      k = p.place,
      night = p.night || k === "night" || k === "space";
    const inside = ["office", "kitchen", "home", "school", "shop", "cafe", "library"].includes(k);
    const bg = inside
      ? ["#ffebce", "#ffdbbc", "#fbe6cd", "#d5eadf", "#ffdded", "#cde8f2"][p.seed % 6]!
      : night
        ? "#3a427e"
        : p.rain
          ? "#8db8dc"
          : k === "snow"
            ? "#bddbfa"
            : k === "desert"
              ? "#ffc09c"
              : "#84d8f5";
    const gradient = c.createLinearGradient(0, 0, 0, 207);
    gradient.addColorStop(0, bg);
    gradient.addColorStop(1, night ? "#897aac" : inside ? "#fff9e7" : "#fff1bc");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 384, 216);
    if (!inside) {
      if (night) {
        for (let j = 0; j < 24; j++)
          this.star((p.seed + j * 67) % 391, (p.seed + j * 53) % 142, 2 + (j % 4) + Math.sin(t * tau), milk);
        this.oval(315, 38, 20, 20, milk);
        this.oval(322, 31, 17, 17, bg);
      } else {
        if (!p.rain && k !== "snow") {
          const sx = 55 + (p.seed % 270);
          this.oval(sx, 43, 32, 32, "#fff7c289");
          this.oval(sx, 43, 23, 23, "#ffe878");
        }
        for (let j = 0; j < 4; j++)
          this.thing(
            "cloud",
            ((j * 119 + (p.seed % 74) + 13 * Math.sin(t * tau)) % 480) - 35,
            24 + (j % 2) * 31,
            0.65 + (j % 3) * 0.35,
            0,
            p,
          );
      }
      if (k === "space") {
        this.oval(76, 58, 30, 30, pink);
        this.oval(76, 58, 46, 7, "", gold, 6);
        this.oval(328, 132, 17, 17, mint);
      }
      if (["city", "airport", "station", "night", "rain", "stadium"].includes(k)) {
        for (let i = 0; i < 11; i++) {
          const x = i * 39 - 10,
            y = 56 + (((p.seed % 53) + i * 31) % 68);
          this.box(x, y, 38, 160 - y, 4, night ? "#393c70" : i % 2 ? "#93b9d4" : "#72a3c0");
          for (let j = 0; j < 3; j++)
            for (let n = 0; n < 3; n++)
              this.box(x + 5 + n * 10, y + 9 + j * 19, 6, 10, 1, night ? gold : "#dceaf9");
        }
        if (k === "airport") this.thing("plane", 86, 45, 0.85, -12, p);
        if (k === "station") {
          this.line(navy, 6, 344, 56, 344, 166);
          this.box(302, 44, 76, 33, 7, milk, navy);
          this.thing("train", 341, 62, 0.52, 0, p);
        }
        if (k === "stadium")
          for (let i = 0; i < 33; i++) this.oval(i * 12, 124 + (i % 3) * 8, 7, 8, coats[i % coats.length]!);
      } else if (k === "beach") {
        this.box(0, 91, 384, 85, 0, "#3cbcca");
        for (let i = 0; i < 12; i++)
          this.line(
            "#b1faf0",
            3,
            (i * 112) % 374,
            96 + ((i * 37) % 52),
            ((i * 112) % 374) + 23 + 5 * Math.cos(t * tau),
            96 + ((i * 37) % 52),
          );
        this.line(brown, 10, 31, 165, 25, 82, 38, 51);
        for (const rot of [-60, -15, 35, 80, 120])
          this.group(36, 52, 1, rot, () => this.curve(teal, 14, 0, 0, 22, -28, 54, -8));
      } else {
        for (const x of [24, 160, 283, 385])
          this.path(
            [x - 120, 164, x, 56 + (x % 21), x + 107, 164],
            k === "desert" ? "#e6a35c" : k === "snow" ? "#93b8d0" : "#67b8a1",
          );
        if (["mountains", "snow"].includes(k))
          for (const x of [24, 160, 283, 385])
            this.path(
              [
                x - 28,
                80 + (x % 21),
                x,
                56 + (x % 21),
                x + 27,
                80 + (x % 21),
                x + 10,
                77 + (x % 21),
                x - 1,
                89 + (x % 21),
              ],
              snow,
            );
        if (["park", "forest"].includes(k))
          for (const x of [17, 67, 317, 374])
            this.thing("tree", x, 115 - (x % 27), k === "forest" ? 2.1 : 1.5, 0, p);
      }
    } else {
      if (k === "school") {
        this.box(38, 18, 308, 115, 7, "#b26b3c");
        this.box(45, 25, 294, 101, 3, "#34796f");
        this.text("A  B  C", 245, 53, 22, "#d0eedc");
        this.line(milk, 3, 218, 73, 276, 73);
      } else if (["library", "shop"].includes(k)) {
        for (let r = 0; r < 3; r++) {
          this.box(8, 51 + r * 42, 368, 7, 2, "#c47d4f");
          for (let i = 0; i < 19; i++) {
            const h = 19 + ((i * 7 + r * 13) % 18);
            this.box(15 + i * 19, 51 + r * 42 - h, 14, h, 2, ["#e89c76", "#87b1aa", "#85b9ca", "#f0c06f"][i % 4]!);
            this.line(milk, 2, 18 + i * 19, 45 + r * 42, 26 + i * 19, 45 + r * 42);
          }
        }
      } else {
        this.box(22, 20, 120, 98, 6, p.rain ? "#87acd1" : night ? "#605f97" : "#9cdef3", milk, 8);
        this.line(milk, 6, 82, 23, 82, 115);
        this.line(milk, 6, 23, 66, 141, 66);
        if (p.rain)
          for (let i = 0; i < 14; i++) {
            const x = 27 + i * 8,
              y = 27 + ((i * 17 + t * 78) % 78);
            this.line(milk, 2, x, y + 6, x + 2, y);
          }
        if (k === "office") {
          for (let n = 0; n < 4; n++)
            this.box(235 + n * 24, 89 - n * 14, 16, 25 + n * 14, 3, n % 2 ? teal : orange);
          this.line(navy, 3, 229, 115, 335, 115);
        }
        if (k === "home") {
          this.box(232, 28, 113, 77, 4, milk, brown, 4);
          this.thing("mountain", 283, 66, 1.14, 0, p);
          this.oval(312, 47, 8, 8, gold);
        }
        if (k === "kitchen" || k === "cafe") {
          this.box(211, 14, 161, 72, 4, "#c47955");
          for (let i = 0; i < 3; i++) this.thing("cup", 237 + 54 * i, 56, 0.73, 0, p);
          this.box(0, 118, 384, 35, 2, "#f4b881");
        }
        this.thing("tree", 354, 122, 1.1, 0, p);
        this.box(333, 134, 42, 27, 5, "#d47c60");
      }
      this.box(0, 147, 384, 9, 0, "#b47d65");
    }
    const road = ["city", "station", "airport", "night", "rain"].includes(k);
    this.box(
      0,
      154,
      384,
      65,
      0,
      inside
        ? "#e8b780"
        : road
          ? "#808eae"
          : k === "snow"
            ? "#e8f5fa"
            : k === "beach" || k === "desert"
              ? "#ffda8e"
              : k === "space"
                ? "#877bba"
                : "#90d389",
    );
    for (let i = 0; i < 9; i++)
      this.oval((57 * i + p.seed) % 384, 162 + ((i * 7) % 53), 4 + (i % 8), 2.2, "#ffffff66");
    if (road) for (let i = 0; i < 6; i++) this.box(i * 70, 203, 40, 4, 2, milk);
    if ((p.rain && !inside) || k === "snow")
      for (let i = 0; i < 61; i++) {
        const x = (i * 89) % 395,
          y = (i * 71 + t * 432) % 216;
        if (k === "snow") this.oval(x, y, 2, 2, snow);
        else this.line("#f1faffaf", 2.3, x, y, x - 4, y + 12);
      }
  }
  hero(
    kind: Actor,
    x: number,
    y: number,
    s: number,
    rotation: number,
    sign: number,
    m: Mood,
    pose: string,
    f: number,
    coat: string,
  ) {
    const base = fur[kind],
      animal = kind !== "person";
    const jump = pose === "jump" || pose === "dance" || pose === "celebrate",
      fast = pose === "run" || pose === "chase",
      doze = pose === "sleep";
    const beat = Math.sin(f * 3),
      wave = Math.sin(f),
      swing = fast ? beat * 17 : jump ? beat * 6 : 2 * wave;
    const sad = ["nervous", "scared", "sad", "embarrassed", "confused"].includes(m);
    const happy = ["delighted", "proud", "excited", "relieved"].includes(m);
    const worry = ["surprised", "scared", "nervous"].includes(m);
    this.group(
      x,
      y,
      sign * s,
      rotation,
      () => {
        if (["fox", "dog", "cat"].includes(kind))
          this.group(-19, -38, 1, -18 + 14 * beat, () => {
            this.curve(ink, 16, 0, 0, -42, 0, -25, -28);
            this.curve(base, 11, 0, 0, -42, 0, -25, -28);
            this.oval(-25, -29, 6, 7, milk);
          });
        for (const d of [-1, 1]) {
          const a = pose === "pedal" ? d * (8 + 13 * Math.cos(f * 2)) : d * 11 + swing * d,
            b = pose === "pedal" ? -1 + 18 * d * Math.sin(2 * f) : -8 - (fast ? Math.max(0, d * beat) * 12 : 0);
          this.line(ink, 12, d * 10, -37, d * 11 + swing * d * 0.4, -20, a, b);
          this.box(a - 8, b - 4, 21, 12, 5, kind === "penguin" ? gold : milk, ink, 2.9);
        }
        this.box(-23, -77, 46, 52, 17, coat, ink, 3.6);
        this.box(-23, -41, 46, 13, 5, navy, ink, 2);
        this.curve(milk, 4, -18, -60, 0, -48, 18, -60);
        this.star(0, -49, 6, gold, 5);
        for (const d of [-1, 1]) {
          let handX = d * 30,
            handY = -41;
          if (fast) {
            handX = d * 21 - d * swing;
            handY -= Math.abs(swing);
          }
          if (jump || m === "excited") {
            handX = d * (46 + 3 * wave);
            handY = -89 + 9 * beat * d;
          }
          if (["talk", "meet", "listen", "argue", "think", "find", "react"].includes(pose) && d === 1) {
            handY = -77 + 7 * beat;
            handX = 43;
          }
          if (["balance", "juggle", "fall", "pedal"].includes(pose)) {
            handX = d * 52;
            handY = -69 + d * 12 * beat;
          }
          if (
            [
              "give",
              "lift",
              "carry",
              "open",
              "drink",
              "throw",
              "catch",
              "eat",
              "read",
              "work",
              "draw",
              "spill",
              "write",
              "play",
            ].includes(pose)
          ) {
            handY = -61 + beat * 3;
            handX = d > 0 ? 43 : 19;
          }
          this.line(ink, 14, d * 18, -63, handX, handY);
          this.line(coat, 9, d * 18, -63, handX, handY);
          this.oval(handX, handY, 7, 8, base, ink, 2.8);
        }
        this.group(
          1,
          -99 + (sad ? 3 : 0) + wave * 2.8,
          1,
          (m === "confused" ? 11 : doze ? 12 : m === "embarrassed" ? -7 : 0) + 2.8 * beat,
          () => {
            if (kind === "cat" || kind === "fox") {
              for (const d of [-1, 1]) {
                this.path([d * 36, -9, d * 35, -44, d * 11, -25], base, ink, 3.4);
                this.path([d * 31, -19, d * 31, -34, d * 21, -23], pink);
              }
            } else if (kind === "rabbit") {
              for (const d of [-1, 1])
                this.group(d * 16, -37, 0.98, d * (10 + wave * 5), () => {
                  this.oval(0, 0, 10, 25, milk, ink, 3);
                  this.oval(0, -1, 5, 18, pink);
                });
            } else if (kind === "panda" || kind === "bear" || kind === "frog") {
              for (const d of [-1, 1]) this.oval(26 * d, -25, 14, 14, kind === "panda" ? ink : base, ink, 3);
            }
            this.oval(0, 0, 41, 35, base, ink, 3.6);
            if (kind === "dog")
              for (const d of [-1, 1])
                this.group(d * 36, -7, 1, -17 * d + wave * 4, () => this.oval(0, 0, 11, 24, brown, ink, 3));
            if (kind === "person") {
              this.oval(-36, 5, 8, 9, base, ink);
              this.curve(ink, 15, -34, -16, -9, -45, 30, -22);
              this.oval(-23, -22, 16, 15, ink);
              this.oval(13, -26, 19, 12, ink);
            }
            if (kind === "penguin") {
              this.oval(-10, 5, 22, 25, milk);
              this.oval(14, 5, 22, 25, milk);
            }
            if (kind === "panda") for (const d of [-1, 1]) this.oval(d * 17 + 3, -1, 13, 14, ink);
            if (["bear", "cat", "dog", "fox", "rabbit"].includes(kind)) this.oval(3, 15, 25, 17, milk);
            for (const d of [-1, 1]) {
              const a = d * 16 + 3,
                close = doze || m === "calm" || m === "relieved" || Math.cos(f * 2 + 0.25) > 0.986;
              this.oval(
                d * 27 + 2,
                12,
                m === "embarrassed" ? 12 : 7,
                m === "embarrassed" ? 8 : 4,
                m === "embarrassed" ? "#f04a58c9" : "#ff8083a8",
              );
              if (close || m === "delighted" || m === "excited")
                this.curve(kind === "panda" ? milk : ink, 3.6, a - 6, 0, a, happy ? -10 : 9, a + 6, 0);
              else {
                const h = m === "bored" || m === "tired" ? 5 : worry ? 12 : 9;
                this.oval(a, 0, 9, h, milk, ink, 2);
                this.oval(a + 1.7 + (m === "nervous" ? beat * 2 : 0), 1, 5.7, h * 0.79, ink);
                this.oval(a + 3, -2, 2.1, 2.2, snow);
              }
              const brow = m === "determined" || m === "angry" ? -6 : sad ? 5 : 0;
              const h = -15 - (worry ? 4 : m === "confused" && d === 1 ? 7 : 0);
              this.line(kind === "penguin" ? milk : ink, 3, a - 6, h - d * brow * 0.6, a + 6, h + d * brow * 0.6);
            }
            if (animal && kind !== "frog") {
              if (kind === "penguin") this.path([-5, 9, 11, 9, 3, 16], gold, ink, 1.6);
              else this.oval(3, 10, 4.5, 3, ink);
            }
            if (worry || m === "excited" || ["laugh", "eat", "talk", "sneeze", "argue"].includes(pose)) {
              this.oval(3, 21, 6 + (m === "excited" ? 4 : 0), 5 + 2 * beat, ink);
              this.oval(3, 23, 4, 2, pink);
            } else this.curve(ink, 2.9, -6, 19, 3, 19 + (sad || m === "angry" ? -8 : happy ? 14 : 4), 12, 19);
            if (m === "sad" || m === "nervous" || m === "scared")
              this.oval(-24, 8 + (12 * (1 + wave)) / 2, 3.3, 6, sky, blue, 1.1);
            if (m === "angry") this.line(red, 5, -37, -29, -38, -38, -29, -36, -26, -45);
            if (m === "confused" || m === "surprised") this.text(m === "confused" ? "?" : "!", 46, -35, 34, ink);
            if (kind === "cat")
              for (const d of [-1, 1])
                for (const j of [-1, 1]) this.line(ink, 1.7, d * 29, 12 + j * 2, d * 47, 12 + j * 6);
          },
        );
      },
      s,
    );
  }
}

export const ART_WIDTH = 384,
  ART_HEIGHT = 216;
export function paintCartoon(c: CanvasRenderingContext2D, p: CartoonPlan, t: number) {
  const a = new Art(c, t * tau),
    f = t * tau,
    w = Math.sin(f),
    r = (1 - Math.cos(f)) * 0.5,
    b = Math.sin(3 * f);
  const { action, prop, actor, seed } = p;
  const laughing = action==="react" && p.mood==="delighted" && /laugh|giggl|chuckl|हँसी|हंसना/iu.test(p.phrase);
  const angle = (seed >>> 11) % 4;
  const reset = ease((t - 0.88) / 0.12),
    progress = ease((t - 0.11) / 0.57) * (1 - reset),
    impact = ease((t - 0.44) / 0.13) * (1 - reset);
  const arc = Math.sin(progress * Math.PI),
    m = impact > 0.5 ? p.end : p.mood;
  c.save();
  c.scale(c.canvas.width / ART_WIDTH, c.canvas.height / ART_HEIGHT);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (
    seed & 128 &&
    !["money", "clock", "think", "talk", "meet", "listen", "sleep", "argue", "choose", "wait", "find"].includes(
      action,
    ) &&
    p.prop !== "money" &&
    p.place !== "school" &&
    m !== "confused" && !laughing
  ) {
    c.translate(384, 0);
    c.scale(-1, 1);
  }
  a.background(p, t);
  const duet = ["give", "talk", "argue", "meet", "listen"].includes(action);
  const colors = coats[(seed >>> 4) % coats.length]!;
  const buddy = p.other ?? actorsForFriend(actor, seed);
  let x = duet ? 93 : prop === "none" ? 190 : 134,
    y = 185,
    scale = 1,
    rot = 0;
  let px = 248,
    py = 126 + 4 * w,
    size = 1.25,
    tilt = 4 * b,
    draw = prop !== "none",
    z = prop;
  let spark = false;
  const rider = action === "travel" && prop === "custom";
  const travel = ["car", "bus", "train", "plane", "bicycle", "boat", "rocket"].includes(prop);
  const shadows = (xx: number, yy: number, k: number) => a.oval(xx, yy, 48 * k, 7 * k, "#35315b32");
  const who = (
    kind: Actor,
    xx: number,
    yy: number,
    k: number,
    deg: number,
    d: number,
    mood: Mood,
    pose: string,
    time: number,
    color: string,
  ) => {
    shadows(xx, 189, k);
    a.hero(kind, xx, yy, k, deg, d, mood, pose, time, color);
  };
  switch (action) {
    case "run":
    case "chase":
    case "leave":
      x = 56 + progress * (action === "run" ? 198 : 113);
      y -= Math.abs(b) * 10;
      rot = 8;
      px = action === "leave" ? 229 + progress * 175 : x + 117 + 12 * w;
      py = travel ? 145 : 120 + 10 * b;
      size = travel ? 1.88 : 1.1;
      if (p.other && !draw) who(buddy, px, 184 - Math.abs(w) * 12, 0.73, 4, 1, "surprised", "run", f + 1, red);
      for (let i = 0; i < 3; i++) a.line(milk, 4, x - 60 - i * 4, 123 + i * 13, x - 39, 123 + i * 13);
      break;
    case "jump":
    case "climb":
      x = 75 + 232 * progress;
      y -= (56 + angle * 3) * arc;
      scale = 0.69;
      rot = (6 + angle * 5) * w;
      z = draw ? prop : "puddle";
      px = 192;
      py = z === "puddle" ? 183 : 164;
      size = z === "mountain" ? 1.65 : 0.94;
      if (prop === "none" && action === "jump" && !/over|across/i.test(p.phrase)) draw = false;
      else draw = true;
      if (action === "climb") {
        x = 82 + 131 * progress;
        y = 184 - 83 * progress;
        z = "mountain";
        px = 238;
        py = 143;
        draw = true;
      }
      if (draw) {
        a.thing(z, px, py, size, 0, p);
        draw = false;
      }
      break;
    case "drop":
    case "spill":
    case "fall": {
      x = 130 + 16 * impact;
      rot = action === "fall" ? -61 * impact : -7 * impact;
      const q = clamp((t - 0.14) / 0.38) * (1 - reset);
      const floor = 1 - Math.abs(Math.sin((q - 0.7) * 16)) * 0.13;
      py = 110 + 56 * (q < 0.7 ? (q * q) / 0.49 : floor);
      if (action === "spill") {
        px = 201;
        py = 118;
        tilt = progress * 125;
        size = 1.03;
        a.oval(268, 183, 47 * impact, 9, prop === "cup" ? "#a4512d" : blue);
        if (p.second) a.thing(p.second, 285, 151, 1.14, 0, p);
        if (q > 0.36)
          for (let i = 0; i < 7; i++) {
            const n = (t * 4 + i / 7) % 1;
            a.oval(px + 16 + 45 * n, 121 + 57 * n * n, 3, 5, brown);
          }
      } else {
        px = 191 + progress * 60;
        tilt = progress * 122;
        if (action === "fall") {
          z = prop === "none" ? "banana" : prop;
          draw = true;
          py = 175;
          px = 182;
        }
      }
      if (impact > 0.35) for (const d of [-1, 1]) a.star(241 + d * 46, 129 + 11 * w, 12, gold);
      break;
    }
    case "bounce":
    case "throw":
    case "catch":
      px = action === "catch" ? 314 - 139 * progress : 172 + 146 * progress;
      py = action === "bounce" ? 167 - 89 * Math.abs(Math.sin(f * 1.5)) : 119 - 82 * arc;
      tilt = progress * 300;
      size = 0.94;
      break;
    case "give":
    case "listen":
    case "meet":
    case "talk":
    case "argue": {
      x = 70 + 30 * progress;
      const give = action === "give";
      const receiving = /\b(?:received|receive|borrow\w*)\b/i.test(p.phrase);
      const change = receiving ? 1 - progress : progress;
      who(
        buddy,
        384 - x,
        185,
        0.96,
        3 * b,
        -1,
        action === "argue"
          ? "angry"
          : action === "listen" && prop === "heart"
            ? impact < 0.5
              ? "sad"
              : "relieved"
            : give && impact < 0.5
              ? "surprised"
              : "delighted",
        give ? "give" : action === "listen" ? "talk" : "meet",
        f + 0.45,
        colors === red ? blue : red,
      );
      if (give) {
        px = x + 36 + change * (312 - x * 2);
        py = 119 - 31 * arc;
        size = 1;
      } else {
        px = 192;
        py = 127;
        size = 0.9;
      }
      if (!draw || !give) {
        const xx = t < 0.5 ? 152 : 229;
        a.box(xx - 34, 14, 68, 40, 17, milk, ink, 2);
        a.path([xx, 52, xx + (t < 0.5 ? -15 : 15), 65, xx + (t < 0.5 ? -11 : 11), 51], milk);
        if (action === "meet") a.text("Hi!", xx, 35, 22, teal);
        else if (action === "argue") a.text("!", xx, 35, 26, red);
        else for (let i = 0; i < 3; i++) a.oval(xx - 13 + i * 13, 35 + Math.sin(f * 4 + i) * 3, 4, 4, teal);
      }
      break;
    }
    case "balance":
    case "juggle":
      x = 192;
      scale = 0.78;
      rot = 7 * w;
      if (draw)
        for (let i = 0; i < 3; i++) {
          const u = (t * (angle === 1 ? 1 : 2) + i / 3) % 1;
          const dx = action === "juggle" ? Math.cos(u * tau) * (77 + angle * 5) : (i - 1) * 58;
          const dy =
            action === "juggle" ? 122 - (83 + angle * 6) * Math.abs(Math.sin(u * tau)) : 39 + dx * 0.19 * w;
          a.thing(prop, x + dx, dy, 0.72, 22 * b + i * 20, p);
        }
      draw = false;
      break;
    case "hide":
    case "under":
      x = 178 + 21 * w;
      scale = 0.53;
      y = 183;
      if (action === "under" && prop === "table") {
        px = 190;
        py = 126;
        size = 2.57;
        tilt = 0;
      } else {
        x = 133 + 53 * r;
        px = 223;
        py = 133;
        size = 2.2;
        tilt = 0;
      }
      break;
    case "travel":
    case "fly":
      x = 80 + progress * 146;
      y = action === "fly" ? 169 : 170;
      rot = 4 * b;
      px = prop === "kite" ? x + 83 : x + 36;
      py = action === "fly" ? 58 + 24 * w : 153;
      size = travel ? 2 : 1.2;
      if (action === "fly") {
        x = 99;
        px = 178 + 140 * progress;
        if (prop === "kite") a.line(ink, 2, x + 27, y - 60, px, py + 22);
      }
      if (action === "travel") {
        if (p.second === "money" && impact > 0.15) a.thing("money", 70, 100 - 40 * impact, 1.2 * impact, 5 * w, p);
        scale = 0.83;
        y = 159;
        tilt = 1.4 * b;
        if (rider) {
          x = 73 + 234 * (0.5 - 0.5 * Math.cos(f));
          px = x;
          py = 158;
          scale = 0.76;
          size = 1.18;
          y = 149;
          rot = 6 * w;
          tilt = 3 * w;
        }
      }
      break;
    case "wait":
    case "think":
    case "find":
    case "choose":
      x = 121 + (13 + angle * 5) * w;
      rot = (4 + angle * 2) * w;
      px = 270;
      py = action === "find" ? 170 - 47 * progress : action === "wait" && travel ? 141 : 89 + 7 * w;
      size = 1.65;
      if (action === "find") {
        if (prop !== "money" || p.second !== "key") a.oval(px + 16, 164, 50 * (1 - progress), 24, leaf);
        if (impact > 0.5) spark = true;
      }
      if (action === "wait" && prop === "clock") {
        a.thing("clock", px, py, size, 0, p);
        draw = false;
        a.line(ink, 4, px, py, px + 24 * Math.sin(2 * f), py - 24 * Math.cos(2 * f));
      }
      if (action === "choose" && p.second) a.thing(p.second, 271, 158, 1.01, w * 10, p);
      if (!draw && prop === "none") {
        a.oval(187, 83, 6, 6, milk);
        a.oval(203, 60, 9, 9, milk);
        a.oval(258, 45, 47, 37, milk);
        a.text("?", 258, 44, 42, ink);
      }
      break;
    case "eat":
    case "drink":
    case "draw":
    case "read":
    case "work":
    case "write":
    case "open":
    case "play":
      x = 163;
      px = 209;
      py = 131 + 2 * b;
      tilt = 6 * w;
      if (action === "work" && prop === "laptop" && p.second === "money" && impact > 0.05)
        a.thing("money", 285, 131 - 51 * impact, impact, 6 * w, p);
      if (action === "work" && prop === "meal") {
        x = 127;
        a.box(69, 161, 253, 32, 6, brown, ink);
        a.oval(218, 157, 40, 9, orange, ink);
        a.box(179, 121, 77, 33, 9, red, ink);
        a.oval(217, 121, 39, 10, milk, ink);
        a.oval(217, 122, 33, 7, gold);
        a.line(brown, 7, 166, 125, 217 + 14 * w, 121 + 4 * b);
        for (let n = 0; n < 3; n++)
          a.curve(milk, 4, 195 + n * 20, 105, 183 + n * 20 + 10 * w, 95, 195 + n * 20, 75 + 3 * b);
        draw = false;
        break;
      }
      if (action === "eat" && prop === "meal") {
        x = 132;
        a.box(67, 158, 242, 17, 5, brown, ink);
        a.thing("meal", 223, 142, 1.18, 0, p);
        const lift = (1 - Math.cos(f * 2)) / 2;
        const sx = 215 - 80 * lift,
          sy = 135 - 45 * lift;
        a.line(ink, 5, 174, 126 + 2 * b, sx, sy);
        a.oval(sx, sy, 10, 5, sky, ink, 1.8);
        if (lift < 0.92 && Math.sin(f * 2) > 0) a.oval(sx, sy - 4, 8, 4, gold);
        draw = false;
        break;
      }
      if (action === "eat" || action === "drink") {
        px -= 29 * r;
        py -= 29 * r;
        tilt = -35 * r;
        size = 1 - 0.31 * progress;
      }
      if (action === "work" || action === "write" || action === "read" || action === "draw") {
        a.box(69, 169, 257, 57, 7, "#ac6344", ink);
        a.box(62, 158, 272, 18, 6, "#f6ba76", ink);
        if (action === "draw" || action === "write") {
          px += 11 * w;
          py -= 4;
          tilt = 31 + 13 * b;
          a.box(155, 153, 113, 14, 4, milk, navy);
          a.line(blue, 2, 167, 160, 168 + 68 * progress, 160);
        }
      }
      if (action === "work" && /\b(?:fix(?:es|ed|ing)?|repair\w*|mend\w*)\b/i.test(p.phrase)) {
        x = 123;
        px = 227;
        py = 126;
        tilt = 0;
        size = 1.1;
        if (prop === "kite") {
          // Patch a visible tear and let the repaired kite catch the wind.
          // The scrap travels to the hole before the kite takes off.
          const patch = ease((t - 0.22) / 0.28),
            lift = ease((t - 0.55) / 0.27);
          px += lift * 49;
          py -= lift * (67 + 6 * w);
          if (lift > 0) a.line(ink, 2, 161, 124, px, py + 21);
          a.thing("kite", px, py, 1.19, 0, p);
          a.line(ink, 3, px - 4, py - 20, px + 3, py - 11, px - 3, py - 4, px + 5, py + 3);
          const dx = 167 + (px - 167) * patch,
            dy = 132 + (py - 9 - 132) * patch;
          a.group(dx, dy, 1.0, 25 - 35 * patch, () => {
            a.box(-14, -9, 28, 18, 3, milk, ink);
            a.line(blue, 2, -10, -4, 10, -4);
            a.line(teal, 2, -10, 1, 5, 1);
            a.line(red, 2, -10, 5, 0, 5);
          });
          draw = false;
          spark = lift > 0.3;
          break;
        }
        if (prop === "lightbulb") {
          if (impact > 0.35) {
            a.star(px, py - 10, 44 + 3 * w, gold, 12);
            a.oval(px, py - 10, 35, 35, "#fff2a0");
          }
          a.box(px - 12, py + 8, 24, 22, 4, ink);
          a.oval(px, py - 8, 25, 25, impact > 0.35 ? "#fff9ce" : "#9faac2", ink);
          a.line(ink, 2.7, px - 5, py + 10, px - 9, py - 10, px, py - 4, px + 9, py - 10, px + 5, py + 10);
          draw = false;
        }
        a.group(149, 142, 1, -18 + 13 * b + impact * 30, () => {
          a.line(ink, 9, 0, 0, 51, 0);
          a.line(sky, 5, 0, 0, 51, 0);
          a.oval(51, 0, 10, 10, sky, ink, 2.3);
          a.path([51, 0, 63, -6, 63, 6], ink);
        });
        spark = impact > 0.6;
      }
      if (action === "play") {
        px = 235;
        py = 155 - 47 * Math.abs(b);
        tilt = 23 * w;
        if (prop === "custom" && /\b(?:violin|fiddle)s?\b/i.test(p.phrase)) {
          px = 200;
          py = 125 + 2 * w;
          tilt = 46 + 4 * w;
          rot = 4 * w;
          size = 1.49;
        } else if (prop === "guitar") {
          px = 189;
          py = 130;
          tilt = 27 + 5 * w;
          size = 1.44;
        } else if (prop === "cricket") {
          px = 209;
          py = 111;
          tilt = 92 * progress;
          a.oval(238 + r * 76, 160 - 78 * r, 9, 9, red, ink);
        }
      }
      break;
    case "sleep":
      x = 157;
      y = 184;
      rot = -23;
      for (let i = 0; i < 3; i++) a.text("Z", 202 + 25 * i, 102 - 26 * i - 6 * w, 21 + i * 6, navy);
      break;
    case "sneeze":
      rot = 11 * b;
      x = 162;
      for (let i = 0; i < 4; i++)
        a.oval(209 + i * 20, 101 + Math.cos(f + i) * 14, 7 + i * 4, 6 + i * 4, "#fffdf2cc");
      break;
    case "grow":
      px = 271;
      py = 185 - 62 * progress;
      size = 0.22 + progress * 1.75;
      tilt = 2 * w;
      spark = impact > 0.5;
      break;
    case "dance":
    case "celebrate":
      scale = actor === "rabbit" ? 0.91 : 1;
      rot = 10 * b;
      y -= Math.abs(b) * 13;
      spark = true;
      for (let i = 0; i < 31; i++)
        a.group((i * 93 + seed) % 384, (i * 41 + t * 216) % 216, 1, i * 74 + 360 * t, () =>
          a.box(-3, -6, 6, 12, 2, coats[i % 8]!),
        );
      break;
    case "lift":
    case "carry":
      px = 184 + 12 * w;
      py = 120 - (action === "lift" ? 77 * r : 0);
      tilt = 8 * w;
      x = 125;
      break;
    case "swim":
      x = 130 + 48 * w;
      rot = 28;
      break;
    case "blow":
      x = 135;
      px = 195 + 121 * progress;
      py = 113 - 83 * progress;
      tilt = progress * 300;
      break;
    case "react":
    case "cry":
      x = draw ? 128 : 186;
      scale = actor === "rabbit" ? 1 : 1.12;
      rot = m === "confused" ? 6 * w : 3 * w;
      spark = m === "proud" || m === "delighted" || m === "excited";
      break;
  }
  if (rider) {
    a.thing(z, px, py, size, tilt, p);
    draw = false;
  }
  if (laughing) {
    const bounce = Math.sin(f*3);
    y -= 8 * bounce * bounce;
    rot = 7 * bounce;
    a.text("Ha!", 100, 69 - 7 * bounce, 20, ink);
    a.text("Ha!", 273, 55 + 8 * bounce, 23, ink);
  }
  who(actor, x, y, scale, rot, 1, m, laughing ? "laugh" : rider ? "pedal" : action, f, colors);
  if (action === "swim") {
    a.box(0, 117, 384, 99, 0, "#46bddf");
    for (let i = 0; i < 8; i++) a.oval(i * 56 + 9 * w, 123, 31, 12, "#46bddf");
  }
  if (action === "react" && /\bmiss (?:my|the) boss\b/i.test(p.phrase)) {
    a.oval(222, 74, 6, 6, milk);
    a.oval(240, 61, 9, 9, milk);
    a.oval(294, 67, 45, 52, milk, navy, 2);
    a.hero("person", 294, 109, 0.56, 3 * w, -1, "calm", "meet", f, blue);
  }
  const lucky = action === "find" && prop === "money" && p.second === "key";
  if (lucky && impact < 0.6) {
    a.oval(208, 78, 6, 6, milk);
    a.oval(224, 65, 9, 9, milk);
    a.oval(272, 47, 42, 34, milk, ink, 2.2);
    a.thing("key", 272, 47, 1.04, 10 * w, p);
  }
  if (lucky) {
    const radius = 31 * impact;
    if (radius > 0.4) {
      a.oval(px, py, radius, radius, gold, brown, 3);
      a.oval(px, py, radius * 0.78, radius * 0.78, "#ffe172", orange, 2);
      a.star(px, py, radius * 0.57, orange);
    }
  } else if (draw) a.thing(z, px, py, size, tilt, p);
  if (
    action === "play" &&
    (prop === "guitar" || (prop === "custom" && /\b(?:violin|fiddle)s?\b/i.test(p.phrase)))
  ) {
    if (prop === "custom") {
      const xx = px - 8 + 15 * b,
        yy = py + 8 + 15 * b;
      a.line(ink, 5, xx - 38, yy - 38, xx + 36, yy + 36);
      a.line(milk, 1.8, xx - 34, yy - 38, xx + 35, yy + 31);
      a.oval(xx - 32, yy - 32, 8, 7, actor === "panda" ? ink : fur[actor], ink, 2);
    }
    for (let i = 0; i < 3; i++) {
      const beat = (t * 2 + i / 3) % 1,
        nx = 266 + 54 * beat + 8 * Math.sin(beat * tau),
        ny = 111 - 83 * beat;
      const color = [navy, red, teal][i]!;
      a.oval(nx, ny, 7, 5, color);
      a.line(color, 3, nx + 5, ny, nx + 5, ny - 20, nx + 14, ny - 16);
    }
  }
  if (spark)
    for (let i = 0; i < 7; i++)
      a.star(
        36 + ((seed + 113 * i) % 313),
        21 + ((43 * i) % 110),
        (9 + i) * (0.64 + 0.35 * Math.sin(f * 2 + i)),
        i % 2 ? gold : milk,
      );
  if (!p.exact && !p.ai) {
    const word = (
      p.focus ||
      p.phrase
        .split(" ")
        .filter((v) => v.length >= 4)
        .slice(0, 3)
        .join(" ")
    )
      .replace(/\.$/, "")
      .slice(0, 36);
    if (word && action === "think") {
      a.box(200, 15, 167, 58, 22, milk, ink, 3);
      a.text(word, 283, 44, 20, teal, 150);
    }
  }
  c.restore();
}
function actorsForFriend(actor: Actor, seed: number): Actor {
  const cast: Actor[] = ["rabbit", "fox", "penguin", "bear", "cat", "panda", "frog"];
  const n = (seed >>> 9) % cast.length;
  return cast[n] === actor ? cast[(n + 1) % cast.length]! : cast[n]!;
}
