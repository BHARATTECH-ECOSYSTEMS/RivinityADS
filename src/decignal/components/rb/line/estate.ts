// The home hero as a living ink drawing (11-23, Aarav's reference: a line-art street that lives). An Indian industrial
// estate drawn as a street elevation with one thin pen. The story is one order: a goods truck stops at Gate 1 (the guard
// raises a hand, the boom lifts), docks beside the Plant 2 dispatch bay, the shutter rolls up, a loader carries the last
// carton out while the supervisor checks the load on a tablet; the tick lands on the tablet and, a beat later, on the
// screen in the office window next door. The shutter comes down and the truck leaves. 16 s loop. The street keeps its
// own time: two workers walk the pavement, a cyclist rides through, birds sit on the power line, a dog sleeps by the
// gate. Pointer movement is wind (flag, neem tree, a lunch bag); the truck's horn (click) sends the birds up and wakes
// the dog; the supervisor nods when clicked. Words are generic roles only (Plant 2, Dispatch, Gate 1, Office).
import { el, pen, shape, blot, paint, limb, shoe, place, joint, inkDefs, run, f, PEN, PAPER, type Vec, type Limb } from "./ink";
import { gait } from "./gait";
import { spring, pendulum, pointerWind, smooth, ease, clamp, lerp } from "./motion";

// The hero floor is ~5:1, so the drawing is too: internal x -180..1380, y 40..352 (sky trimmed).
export const W = 1560, H = 312;
const OX = 180, OY = 40;
const GROUND = 332;
const LOOP = 16;
const FIG = 0.72; // figure scale: a 95-unit person stands ~68 px; the truck (x1.2) is ~1.8 people tall
const TS = 1.2;
const SCENE_PEN = PEN * 0.62; // architecture shares the figures' pen
const DET = SCENE_PEN * 0.55;
const BLUE = "#4259d8", BLUE_W = "#d8def7", TANG = "#f0702e", EMER = "#13a673", EMER_W = "#d6efe4", HELMET = "#f4f4f1";

type Carry = "tablet" | "carton" | "bag" | "none";
interface PersonOpts { hat: "helmet" | "cap" | "none"; top: string; vest?: boolean; carry: Carry }
interface PersonFrame { x: number; dir: 1 | -1; dt: number; time: number; wind: number; look?: number; lift?: number; tick?: boolean; holding?: boolean }

/** One person in figure space (feet on y 120, standing at x 40, facing +x), placed with place(). The walk follows the
 *  ground: phase advances by the distance actually travelled, so the stance foot never slides. */
function person(parent: Element, o: PersonOpts) {
  const g = el("g", {}, parent);
  const farArm = limb(g, 3.6);
  const legs = [limb(g, 4.2), limb(g, 4.2)];
  const shoes = [blot(g), blot(g)];
  const body = paint(g, o.top, PEN);
  const vest = o.vest ? paint(g, TANG, PEN * 0.8) : null;
  const strip = o.vest ? pen(g, PEN * 0.5) : null;
  const head = el("ellipse", { rx: 3.6, ry: 4.6, fill: PAPER, stroke: "currentColor", "stroke-width": PEN }, g);
  const hair = o.hat === "none" ? blot(g) : null;
  const hat = o.hat === "helmet" ? paint(g, HELMET, PEN) : o.hat === "cap" ? blot(g) : null;
  const box = o.carry === "carton" ? shape(g, PEN) : null;
  const tape = o.carry === "carton" ? pen(g, PEN * 0.6) : null;
  const nearArm = limb(g, 3.6);
  const bag = o.carry === "bag" ? paint(g, EMER_W, PEN * 0.8) : null;
  const tablet = o.carry === "tablet" ? paint(g, "#2a2d33", PEN * 0.7) : null;
  const screen = o.carry === "tablet" ? paint(g, BLUE_W, PEN * 0.3) : null;
  const tick = o.carry === "tablet" ? pen(g, PEN * 0.9) : null;
  tick?.setAttribute("stroke", EMER);
  const walk = gait({ kind: "walk" });
  const swing = [spring(60, 9), spring(60, 9)];
  const bagSwing = pendulum(14, 2.2);
  let phase = Math.random(), px: number | null = null, goV = 0, nod = -1;
  g.addEventListener("pointerdown", () => { if (nod < 0) nod = 0; });

  return {
    g,
    update(fr: PersonFrame, s = FIG) {
      const moved = px === null ? 0 : Math.abs(fr.x - px);
      px = fr.x;
      const moving = moved > 0.004;
      goV += ((moving ? 1 : 0) - goV) * Math.min(1, fr.dt * 10);
      if (moving) phase += moved / (walk.speed * s * walk.period);
      place(g, fr.x, GROUND, fr.dir, s);
      const p = walk.pose(phase, goV);
      const b = p.bob;
      p.feet.forEach((fo, i) => { legs[i].draw([p.hip, fo.knee, fo.ankle], [0.3, 0.8]); shoe(shoes[i], fo.ankle, fo.pitch); });
      g.insertBefore(legs[p.front].g, body); g.insertBefore(shoes[p.front], body);
      const sh: Vec = [41, 41 + b];
      body.setAttribute("d", `M${f(sh[0] - 6)} ${f(sh[1] + 1)} Q${f(sh[0])} ${f(sh[1] - 2)} ${f(sh[0] + 5)} ${f(sh[1] + 1)} L${f(sh[0] + 6)} ${f(76 + b)} L${f(sh[0] - 8)} ${f(76 + b)} Z`);
      vest?.setAttribute("d", `M${f(sh[0] - 5)} ${f(sh[1] + 3)} L${f(sh[0] + 4.4)} ${f(sh[1] + 3)} L${f(sh[0] + 5.2)} ${f(68 + b)} L${f(sh[0] - 6.6)} ${f(68 + b)} Z`);
      strip?.setAttribute("d", `M${f(sh[0] - 6)} ${f(60 + b)} L${f(sh[0] + 5)} ${f(60 + b)}`);
      let n = 0;
      if (nod >= 0) { nod += fr.dt; n = Math.sin(clamp(nod / 0.6, 0, 1) * Math.PI); if (nod > 0.6) nod = -1; }
      const hc: Vec = [42.6, 31.6 + b + 1.2 * (n + (fr.look ?? 0))];
      head.setAttribute("cx", f(hc[0])); head.setAttribute("cy", f(hc[1]));
      hair?.setAttribute("d", `M${f(hc[0] - 3.8)} ${f(hc[1] - 0.6)} Q${f(hc[0] - 3.6)} ${f(hc[1] - 5.4)} ${f(hc[0] + 0.6)} ${f(hc[1] - 5)} Q${f(hc[0] + 3.4)} ${f(hc[1] - 4.6)} ${f(hc[0] + 3.4)} ${f(hc[1] - 2.6)} Q${f(hc[0] - 0.6)} ${f(hc[1] - 3.2)} ${f(hc[0] - 3.8)} ${f(hc[1] - 0.6)} Z`);
      if (o.hat === "helmet") hat?.setAttribute("d", `M${f(hc[0] - 6)} ${f(hc[1] - 2.4)} L${f(hc[0] + 6.4)} ${f(hc[1] - 2.4)} Q${f(hc[0] + 5)} ${f(hc[1] - 10)} ${f(hc[0])} ${f(hc[1] - 10)} Q${f(hc[0] - 5)} ${f(hc[1] - 10)} ${f(hc[0] - 6)} ${f(hc[1] - 2.4)} Z`);
      if (o.hat === "cap") hat?.setAttribute("d", `M${f(hc[0] - 3.9)} ${f(hc[1] - 1.8)} Q${f(hc[0] - 3.6)} ${f(hc[1] - 6.6)} ${f(hc[0] + 0.4)} ${f(hc[1] - 6.4)} Q${f(hc[0] + 3.6)} ${f(hc[1] - 6)} ${f(hc[0] + 3.8)} ${f(hc[1] - 2.6)} L${f(hc[0] + 7.6)} ${f(hc[1] - 2)} L${f(hc[0] + 3.4)} ${f(hc[1] - 1.2)} Z`);

      const legSwing = (p.feet[0].ankle[0] - 40) / (walk.stride / 2);
      const shF: Vec = [sh[0] - 1, sh[1] + 2], shN: Vec = [sh[0] + 1.6, sh[1] + 2.4];
      const arm = (from: Vec, a: number, l: Limb): Vec => {
        const r = (a * Math.PI) / 180, e: Vec = [from[0] + 17 * Math.sin(r), from[1] + 17 * Math.cos(r)];
        const h: Vec = [e[0] + 16 * Math.sin(r + 0.25), e[1] + 16 * Math.cos(r + 0.25)];
        l.draw([from, e, h], [0.2, 0.5]);
        return h;
      };
      const holding = o.carry === "carton" && fr.holding !== false;
      if (holding) {
        // both hands under the carton at the chest
        farArm.draw([shF, [shF[0] + 5, shF[1] + 15], [shF[0] + 15, shF[1] + 17]], [0.2, 0.4]);
        nearArm.draw([shN, [shN[0] + 6, shN[1] + 15], [shN[0] + 16, shN[1] + 16]], [0.2, 0.4]);
        box?.setAttribute("d", `M${f(sh[0] + 6)} ${f(sh[1] + 4)} L${f(sh[0] + 24)} ${f(sh[1] + 4)} L${f(sh[0] + 24)} ${f(sh[1] + 20)} L${f(sh[0] + 6)} ${f(sh[1] + 20)} Z`);
        tape?.setAttribute("d", `M${f(sh[0] + 6)} ${f(sh[1] + 9)} L${f(sh[0] + 24)} ${f(sh[1] + 9)}`);
      } else {
        box?.setAttribute("d", ""); tape?.setAttribute("d", "");
        arm(shF, swing[0].step(-legSwing * 16 * goV, fr.dt), farArm);
      }
      if (o.carry === "tablet") {
        // the near arm holds the tablet at the chest; raised to read it while checking
        const lift = fr.lift ?? 0;
        const hand: Vec = [shN[0] + 15, shN[1] + 13 - 6 * lift];
        nearArm.draw([shN, [shN[0] + 6, shN[1] + 15 - 2 * lift], hand], [0.2, 0.4]);
        tablet?.setAttribute("d", `M${f(hand[0] - 2)} ${f(hand[1] - 9)} L${f(hand[0] + 4)} ${f(hand[1] - 10)} L${f(hand[0] + 5)} ${f(hand[1] + 4)} L${f(hand[0] - 1)} ${f(hand[1] + 5)} Z`);
        screen?.setAttribute("d", `M${f(hand[0] - 0.8)} ${f(hand[1] - 7.6)} L${f(hand[0] + 3)} ${f(hand[1] - 8.2)} L${f(hand[0] + 3.8)} ${f(hand[1] + 2.6)} L${f(hand[0])} ${f(hand[1] + 3.2)} Z`);
        tick?.setAttribute("d", fr.tick ? `M${f(hand[0] + 0.2)} ${f(hand[1] - 2)} l1.2 1.4 l2 -3` : "");
      } else if (!holding) {
        const a = swing[1].step(legSwing * 16 * goV, fr.dt);
        const hand = arm(shN, o.carry === "bag" ? a * 0.5 + 4 : a, nearArm);
        if (bag) {
          // a lunch bag on its handles, swinging with the stride and the wind
          const ang = bagSwing.step(Math.sin(phase * Math.PI * 2) * 2.4 * goV + fr.wind * 0.4, fr.dt);
          const c = Math.cos(ang), sn = Math.sin(ang);
          const T = (x: number, y: number) => `${f(hand[0] + x * c + y * sn)} ${f(hand[1] - x * sn + y * c)}`;
          bag.setAttribute("d", `M${T(-2, 0)} L${T(2, 0)} L${T(5, 6)} L${T(5, 15)} L${T(-5, 15)} L${T(-5, 6)} Z`);
        }
      }
    },
  };
}

export function mountEstate(host: HTMLElement): () => void {
  // phones show the plant to the gate (the story), not the whole street
  const narrow = host.clientWidth < 600;
  const svg = el("svg", { viewBox: narrow ? `-30 ${OY} 990 ${H}` : `${-OX} ${OY} ${W} ${H}`, role: "img", "aria-label": "An animated delivery truck passes the RivinityADS studio and publisher office" });
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.style.display = "block";
  svg.setAttribute("preserveAspectRatio", "xMidYMax meet");
  host.appendChild(svg);
  const { defs, filter } = inkDefs(svg, "est");
  const clip = (id: string, x: number, y: number, w: number, h: number) => { const c = el("clipPath", { id }, defs); el("rect", { x, y, width: w, height: h }, c); return `url(#${id})`; };
  const root = el("g", { filter }, svg);
  const back = el("g", {}, root), mid = el("g", {}, root), front = el("g", {}, root);
  const P = (parent: Element, d: string, w = SCENE_PEN) => pen(parent, w).setAttribute("d", d);
  const S = (parent: Element, d: string, w = SCENE_PEN) => shape(parent, w).setAttribute("d", d);
  const text = (parent: Element, x: number, y: number, size: number, words: string, display = false) => {
    const t = el("text", { x, y, "font-size": size, "font-weight": 600, fill: "currentColor", "font-family": `var(${display ? "--font-display" : "--font-text"}), sans-serif` }, parent);
    t.textContent = words;
  };

  // ---------- sky: a low sun, the estate's power line from pole to pole, birds on it ----------
  el("circle", { cx: 980, cy: 82, r: 22, fill: "none", stroke: "currentColor", "stroke-width": DET }, back);
  const PL = [-120, 1320];
  const wireY = (x: number, k: number) => 60 + k * 7 + 16 * Math.sin((Math.PI * (x - PL[0])) / (PL[1] - PL[0]));
  for (const k of [0, 1]) P(back, Array.from({ length: 49 }, (_, i) => { const x = PL[0] + (i * (PL[1] - PL[0])) / 48; return `${i ? "L" : "M"}${f(x)} ${f(wireY(x, k))}`; }).join(" "), DET);
  for (const px of PL) {
    P(back, `M${px} ${GROUND} L${px} 50 M${px - 16} 58 L${px + 16} 58 M${px - 12} 66 L${px + 12} 66`, SCENE_PEN);
    P(back, `M${px - 14} 56 l0 -3 M${px + 14} 56 l0 -3 M${px - 10} 64 l0 -3 M${px + 10} 64 l0 -3`, DET);
  }
  // a transformer on the left pole, the estate's own supply
  S(back, `M-136 150 L-104 150 L-104 192 L-136 192 Z`);
  P(back, "M-132 158 L-108 158 M-132 166 L-108 166 M-132 174 L-108 174 M-130 150 l0 -8 M-120 150 l0 -8 M-110 150 l0 -8", DET);
  const SIT = "M-5 0 Q-4 -5 1 -5 Q4 -7 6 -5 L4 -3 Q3 1 -2 1 L-7 2 Z";
  const birds = [600, 628, 1060, 236].map((bx, i) => {
    const g = el("g", {}, back);
    const b = blot(g);
    b.setAttribute("d", SIT);
    return { g, b, x: bx, k: i === 2 ? 1 : 0, seed: i * 1.7 };
  });

  // ---------- the street: kerb, road, paving joints ----------
  P(front, `M-180 ${GROUND} L1380 ${GROUND}`);
  P(front, `M-180 ${GROUND + 10} L1380 ${GROUND + 10}`, DET);
  P(front, Array.from({ length: 51 }, (_, i) => `M${i * 31 - 172} ${GROUND} l-2 10`).join(" "), DET);

  // ---------- Plant 2: a sawtooth shed with north lights, cladding, a water tank ----------
  const SX0 = 40, SX1 = 600, EAVE = 168, TOOTH = 112;
  let roof = `M${SX0} ${EAVE}`;
  for (let x = SX0; x < SX1; x += TOOTH) roof += ` L${x} ${EAVE - 44} L${x + TOOTH} ${EAVE}`;
  S(mid, `${roof} L${SX1} ${GROUND} L${SX0} ${GROUND} Z`);
  for (let x = SX0; x < SX1; x += TOOTH) {
    P(mid, `M${x + 3} ${EAVE - 40} L${x + 3} ${EAVE - 6}`, DET);
    P(mid, Array.from({ length: 4 }, (_, k) => `M${x} ${EAVE - 36 + k * 9} L${x + 10} ${EAVE - 31 + k * 9}`).join(" "), DET);
  }
  P(mid, `M${SX0} ${EAVE + 4} L${SX1} ${EAVE + 4}`, DET);
  P(mid, Array.from({ length: Math.floor((SX1 - SX0) / 9) }, (_, i) => { const x = SX0 + 6 + i * 9; return `M${x} ${EAVE + 8} L${x} ${i % 4 ? 300 : 318}`; }).join(" "), DET * 0.8);
  S(mid, "M384 104 L384 80 Q402 72 420 80 L420 104 Z");
  P(mid, "M384 88 Q402 82 420 88 M386 104 L386 126 M418 104 L418 138 M386 116 L418 110", DET);
  S(mid, "M84 172 L250 172 L250 204 L84 204 Z");
  text(mid, 96, 195, 20, "RivinityADS", true);
  S(mid, `M568 ${GROUND} L568 262 L594 262 L594 ${GROUND} Z`);
  P(mid, `M573 296 l0 6`, SCENE_PEN * 1.4);
  S(mid, "M60 246 L120 246 L120 286 L60 286 Z");
  P(mid, "M75 246 L75 286 M90 246 L90 286 M105 246 L105 286", DET);

  // the dispatch shutter: slats roll up into the box above; the loader works inside, behind it
  const SH = { x0: 410, x1: 560, top: 222 };
  S(mid, `M${SH.x0 - 8} ${SH.top - 16} L${SH.x1 + 8} ${SH.top - 16} L${SH.x1 + 8} ${SH.top} L${SH.x0 - 8} ${SH.top} Z`);
  const bay = el("g", {}, mid);
  el("rect", { x: SH.x0, y: SH.top, width: SH.x1 - SH.x0, height: GROUND - SH.top, fill: "currentColor", opacity: 0.86 }, bay);
  const carton = (x: number, y: number, w: number, h: number) => { S(bay, `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`, DET); P(bay, `M${x + w / 2 - 4} ${y} L${x + w / 2 - 4} ${y + 6} L${x + w / 2 + 4} ${y + 6} L${x + w / 2 + 4} ${y}`, DET); };
  carton(486, 294, 34, 28); carton(522, 294, 30, 28); carton(500, 266, 34, 28);
  P(bay, `M480 ${GROUND - 9} L556 ${GROUND - 9} M480 ${GROUND - 4} L556 ${GROUND - 4}`, DET);
  const loader = person(mid, { hat: "cap", top: PAPER, carry: "carton" });
  const shutter = el("g", {}, mid);
  const slats = shape(shutter, SCENE_PEN);
  const slatLines = pen(shutter, DET);

  // ---------- Gate 1: pillar and flag, a guard cabin with the guard at its window, a boom barrier ----------
  S(mid, `M640 ${GROUND} L640 236 L652 230 L664 236 L664 ${GROUND} Z`);
  S(mid, `M700 ${GROUND} L700 262 L760 262 L760 ${GROUND} Z`);
  S(mid, "M694 262 L766 262 L760 250 L700 250 Z");
  S(mid, "M710 274 L750 274 L750 298 L710 298 Z");
  const guard = el("g", { "clip-path": clip("est-cabin", 710, 274, 40, 24) }, mid);
  paint(guard, BLUE_W, SCENE_PEN).setAttribute("d", "M719 300 Q720 289 731 288 Q742 289 743 300 Z");
  const gHead = el("ellipse", { rx: 2.7, ry: 3.4, cx: 731, cy: 284, fill: PAPER, stroke: "currentColor", "stroke-width": SCENE_PEN }, guard);
  const gCap = blot(guard);
  const gArm = limb(guard, 2.6, SCENE_PEN);
  P(mid, "M730 274 L730 298", DET);
  text(mid, 708, 318, 11, "Review");
  S(mid, `M772 ${GROUND} L772 296 L782 296 L782 ${GROUND} Z`);
  P(mid, "M652 230 L652 176", SCENE_PEN);
  const flag = paint(mid, BLUE, DET);

  // ---------- a neem tree beyond the gate ----------
  const tree = el("g", {}, back);
  P(tree, `M880 ${GROUND} Q884 280 878 236 M879 270 Q866 254 850 248 M881 258 Q896 244 912 240`, SCENE_PEN);
  const crown = el("g", {}, tree);
  for (const [cx, cy, r] of [[878, 214, 30], [848, 232, 22], [910, 226, 24], [868, 190, 20], [896, 196, 18]] as const)
    el("ellipse", { cx, cy, rx: r, ry: r * 0.78, fill: PAPER, stroke: "currentColor", "stroke-width": DET }, crown);
  P(crown, Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, rr = 8 + (i * 7) % 22; return `M${878 + Math.cos(a) * rr} ${212 + Math.sin(a) * rr * 0.7} q3 -2 6 0`; }).join(" "), DET);

  // ---------- the office next door: where the order's record lives; its screen ticks when the load is checked ----------
  S(mid, `M990 ${GROUND} L990 196 L1256 196 L1256 ${GROUND} Z`);
  S(mid, "M984 190 L1262 190 L1262 198 L984 198 Z", DET);
  text(mid, 1006, 186, 13, "Publisher");
  P(mid, "M990 262 L1256 262", DET);
  for (const wx of [1010, 1170]) { S(mid, `M${wx} 214 L${wx + 60} 214 L${wx + 60} 246 L${wx} 246 Z`); P(mid, `M${wx + 30} 214 L${wx + 30} 246 M${wx} 230 L${wx + 60} 230`, DET); }
  S(mid, "M1090 214 L1150 214 L1150 246 L1090 246 Z");
  const desk = el("g", { "clip-path": clip("est-office", 1090, 214, 60, 32) }, mid);
  paint(desk, BLUE_W, SCENE_PEN).setAttribute("d", "M1102 222 L1122 222 L1122 236 L1102 236 Z"); // monitor
  const rows = pen(desk, DET);
  rows.setAttribute("d", "M1105 226 l10 0 M1105 229 l12 0 M1105 232 l8 0");
  const oTick = pen(desk, SCENE_PEN * 1.2);
  oTick.setAttribute("stroke", EMER);
  P(desk, "M1112 236 L1112 240 M1106 240 L1118 240 M1096 241 L1150 241", DET);
  paint(desk, EMER_W, SCENE_PEN).setAttribute("d", "M1126 252 Q1127 236 1136 234 Q1145 236 1146 252 Z"); // the person at the desk
  const oHead = el("ellipse", { rx: 2.7, ry: 3.4, cx: 1136, cy: 229, fill: PAPER, stroke: "currentColor", "stroke-width": SCENE_PEN }, desk);
  blot(desk).setAttribute("d", "M1133 228 Q1133 224 1137 224 Q1140 224 1140 227 Q1137 226 1133 228 Z");
  const oArm = limb(desk, 2.6, SCENE_PEN);
  S(mid, `M1020 ${GROUND} L1020 280 L1050 280 L1050 ${GROUND} Z`);
  P(mid, `M1035 280 L1035 ${GROUND}`, DET);
  S(mid, "M1080 282 L1236 282 L1236 312 L1080 312 Z");
  P(mid, Array.from({ length: 6 }, (_, i) => `M1080 ${286 + i * 4.4} L1236 ${286 + i * 4.4}`).join(" "), DET * 0.8);

  // ---------- a dog asleep by the gate ----------
  const dog = el("g", { style: "cursor:pointer" }, front);
  paint(dog, PAPER, SCENE_PEN).setAttribute("d", `M812 ${GROUND} Q812 ${GROUND - 12} 828 ${GROUND - 12} Q842 ${GROUND - 12} 844 ${GROUND} Z`);
  const dHead = paint(dog, PAPER, SCENE_PEN);
  const dEar = blot(dog);
  const dTail = pen(dog, SCENE_PEN);

  // ---------- the boom (front, so the truck passes behind its raised arm) ----------
  const boom = el("g", {}, front);
  S(boom, "M0 -3 L150 -3 L150 3 L0 3 Z", SCENE_PEN);
  paint(boom, TANG, DET).setAttribute("d", "M22 -3 L36 -3 L36 3 L22 3 Z M64 -3 L78 -3 L78 3 L64 3 Z M106 -3 L120 -3 L120 3 L106 3 Z");

  // ---------- the goods truck: drawn facing +x in its own space, mirrored to drive left ----------
  const truck = el("g", { style: "cursor:pointer" }, front);
  const tbody = el("g", {}, truck);
  paint(tbody, BLUE_W, SCENE_PEN).setAttribute("d", "M0 -100 L124 -100 L124 -30 L0 -30 Z");
  P(tbody, Array.from({ length: 7 }, (_, i) => `M2 ${-91 + i * 9} L122 ${-91 + i * 9}`).join(" "), DET);
  P(tbody, "M31 -100 L31 -30 M62 -100 L62 -30 M93 -100 L93 -30", DET);
  S(tbody, "M-2 -104 L126 -104 L126 -99 L-2 -99 Z", DET);
  S(tbody, "M128 -30 L128 -84 Q129 -92 137 -92 L164 -92 Q172 -92 175 -80 L182 -56 L184 -30 Z");
  S(tbody, "M137 -86 L163 -86 L170 -62 L137 -62 Z", DET);
  P(tbody, "M154 -60 L154 -32 M140 -52 l8 0 M184 -40 l4 0", DET);
  S(tbody, "M176 -76 l6 0 l0 10 l-6 0 Z", DET);
  // the driver, a shape behind the windscreen
  paint(tbody, PAPER, DET).setAttribute("d", "M147 -62 Q147 -72 153 -73 Q159 -72 159 -62 Z");
  el("ellipse", { cx: 153, cy: -77, rx: 3, ry: 3.6, fill: PAPER, stroke: "currentColor", "stroke-width": DET }, tbody);
  blot(tbody).setAttribute("d", "M-4 -30 L188 -30 L188 -24 L-4 -24 Z");
  paint(tbody, TANG, DET).setAttribute("d", "M178 -48 l6 0 l0 5 l-6 0 Z");
  const horn = pen(truck, DET);
  const wheel = (cx: number) => {
    const g = el("g", { transform: `translate(${cx} -14)` }, truck);
    el("circle", { r: 14, fill: "currentColor" }, g);
    el("circle", { r: 7, fill: PAPER, stroke: "currentColor", "stroke-width": DET }, g);
    const spokes = pen(g, DET);
    spokes.setAttribute("d", "M-6 0 L6 0 M0 -6 L0 6");
    return spokes;
  };
  const wheels = [wheel(30), wheel(48), wheel(156)];

  // ---------- people on the street ----------
  const sup = person(front, { hat: "helmet", top: PAPER, vest: true, carry: "tablet" });
  sup.g.style.cursor = "pointer";
  const walkers = [person(front, { hat: "none", top: EMER_W, carry: "bag" }), person(front, { hat: "helmet", top: BLUE_W, carry: "none" })];

  // a cyclist: the bike in scene units, the rider's legs solved from hip to pedal
  const bike = el("g", {}, front);
  const bikeSpokes = [0, 46].map((cx) => {
    const g = el("g", { transform: `translate(${cx} -13)` }, bike);
    el("circle", { r: 13, fill: "none", stroke: "currentColor", "stroke-width": SCENE_PEN }, g);
    el("circle", { r: 1.4, fill: "currentColor" }, g);
    const sp = pen(g, DET * 0.7);
    sp.setAttribute("d", "M-12 0 L12 0 M0 -12 L0 12 M-8.5 -8.5 L8.5 8.5 M-8.5 8.5 L8.5 -8.5");
    return sp;
  });
  const rLegFar = limb(bike, 3, PEN * 0.72);
  P(bike, "M0 -13 L18 -14 L13 -38 M18 -14 L38 -36 L46 -13 M13 -36 L38 -36 M38 -36 L36 -45 L42 -46", SCENE_PEN);
  blot(bike).setAttribute("d", "M8 -40 L19 -40 L17 -38 L9 -38 Z");
  const crank = pen(bike, SCENE_PEN);
  paint(bike, TANG, PEN * 0.72).setAttribute("d", "M11 -42 Q10 -54 22 -66 L28 -63 Q22 -52 21 -42 Z"); // shirt, leaning to the bars
  el("ellipse", { cx: 30, cy: -71, rx: 2.7, ry: 3.4, fill: PAPER, stroke: "currentColor", "stroke-width": PEN * 0.72 }, bike);
  blot(bike).setAttribute("d", "M27 -71 Q27 -76 31 -75.5 Q33.6 -75 33.4 -72.4 Q30 -73.4 27 -71 Z");
  limb(bike, 2.6, PEN * 0.72).draw([[25, -63], [32, -55], [40, -47]], [0.2, 0.4]);
  const rLegNear = limb(bike, 3, PEN * 0.72);

  // ---------- wind and reactions ----------
  const wind = pointerWind(svg, 0.25);
  const flagSpring = spring(30, 4);
  const crownSway = pendulum(6, 1.4);
  let honk = -10, pat = -10, clock = 0;
  truck.addEventListener("pointerdown", () => { if (clock - honk > 4) honk = clock; });
  dog.addEventListener("pointerdown", () => { pat = clock; });

  // routes. Walking speed is the walk preset's own pace at this scale (~35 px/s), so steps match the ground.
  const supX = (t: number) => lerp(lerp(581, 500, smooth(7.4, 10.0, t)), 581, smooth(11.8, 14.4, t));
  const loaderX = (t: number) => lerp(lerp(500, 432, smooth(8.6, 10.4, t)), 500, smooth(10.9, 12.6, t));
  const truckX = (u: number) => {
    // waits with its cab short of the boom's tip (x 927), docks with its tail just short of the open bay, leaves left
    const arrive = ease(clamp(u / 3.0, 0, 1)), dock = ease(clamp((u - 4.3) / 3.0, 0, 1)), leave = smooth(13.4, 15.95, u);
    return lerp(lerp(1620, 1180, arrive), 402, dock) - leave * 830;
  };
  const WALK_LOOP = 48; // the pavement keeps its own, longer time: off the right edge to off the left at walking pace

  const stop = run((time, dt) => {
    clock = time;
    const t = time % LOOP;
    const w = wind.step(time);

    // truck
    const tx = truckX(t), rolling = Math.abs(truckX(t + 1 / 60) - tx) > 0.05;
    truck.setAttribute("transform", `translate(${f(tx)} ${GROUND}) scale(${-TS} ${TS})`);
    const roll = tx / (14 * TS);
    wheels.forEach((s) => s.setAttribute("transform", `rotate(${f((-roll * 180) / Math.PI)})`));
    tbody.setAttribute("transform", `translate(0 ${f(rolling ? Math.sin(time * 18) * 0.35 : 0)})`);
    const hk = time - honk;
    horn.setAttribute("d", hk < 0.7 ? `M192 -44 l7 -3 M193 -38 l8 0 M192 -32 l7 3` : "");

    // gate: the guard raises a hand to the driver, the boom lifts, then lowers once the truck is through
    const up = smooth(3.2, 4.1, t) * (1 - smooth(6.8, 7.6, t));
    boom.setAttribute("transform", `translate(777 300) rotate(${f(-80 * up)})`);
    const wave = smooth(2.4, 2.9, t) * (1 - smooth(4.0, 4.5, t));
    const turn = tx > 760 ? 1 : -1; // the guard faces the truck
    gHead.setAttribute("cx", f(731 + turn * 0.6));
    gCap.setAttribute("d", `M${f(728.2 + turn * 0.6)} 283 Q728 279.4 731.4 279.4 Q734.6 279.6 734.4 282.6 L${f(731 + turn * 0.6 + turn * 5)} 283.2 Z`);
    const gh: Vec = [737 + wave * 3, 296 - wave * 18];
    gArm.draw([[736, 291], [740 + wave * 2, 290 - wave * 6], gh], [0.2, 0.4]);

    // shutter
    const open = smooth(7.2, 8.4, t) * (1 - smooth(12.8, 13.6, t));
    const bottom = lerp(GROUND, SH.top + 6, open);
    slats.setAttribute("d", `M${SH.x0} ${SH.top} L${SH.x1} ${SH.top} L${SH.x1} ${f(bottom)} L${SH.x0} ${f(bottom)} Z`);
    slatLines.setAttribute("d", Array.from({ length: Math.max(0, Math.floor((bottom - SH.top) / 6)) }, (_, i) => `M${SH.x0 + 2} ${f(SH.top + 6 + i * 6)} L${SH.x1 - 2} ${f(SH.top + 6 + i * 6)}`).join(" "));

    // flag, crown, birds (they lift off the wire at the horn and settle back)
    const fl = flagSpring.step(8 + w * 10 + Math.sin(time * 3.1) * 2, dt);
    flag.setAttribute("d", `M652 178 Q${f(664 + fl * 0.3)} ${f(176 - fl * 0.2)} ${f(676 + fl * 0.6)} ${f(180 + Math.sin(time * 6) * 1.5)} L${f(676 + fl * 0.6)} ${f(196 + Math.sin(time * 6 + 1) * 1.5)} Q${f(664 + fl * 0.3)} ${f(194)} 652 196 Z`);
    const sway = crownSway.step(w * 0.6 + Math.sin(time * 0.9) * 0.15, dt);
    crown.setAttribute("transform", `rotate(${f(sway * 2)} 878 260)`);
    for (const bd of birds) {
      const u = clamp((hk - bd.seed * 0.08) / 3.6, 0, 1), air = Math.sin(Math.PI * u);
      const hop = Math.max(0, Math.sin(time * 0.7 + bd.seed * 3) - 0.96) * 60;
      const flying = air > 0.02;
      const bx = bd.x + air * (46 + bd.seed * 12), by = wireY(bd.x, bd.k) - 1 - hop - air * (14 + bd.seed * 2); // a low loop that stays in frame
      const facing = flying ? 1 : Math.sin(time * 0.31 + bd.seed) > 0 ? 1 : -1;
      bd.b.setAttribute("d", flying ? (Math.sin(time * 28 + bd.seed) > 0 ? "M-7 -6 Q-3 -1 0 -1 Q3 -1 7 -6 Q3 -2 0 1 Q-3 -2 -7 -6 Z" : "M-7 2 Q-3 -2 0 -1 Q3 -2 7 2 Q3 0 0 1 Q-3 0 -7 2 Z") : SIT);
      bd.g.setAttribute("transform", `translate(${f(bx)} ${f(by)}) scale(${facing} 1)`);
    }

    // the dog: asleep; lifts its head as the truck comes in, at the horn, or when patted; wags when patted
    const alert = Math.max(smooth(0.8, 1.6, t) * (1 - smooth(4.6, 5.6, t)), hk < 3 ? Math.sin(Math.PI * clamp(hk / 3, 0, 1)) : 0, clock - pat < 2.4 ? Math.sin(Math.PI * clamp((clock - pat) / 2.4, 0, 1)) : 0);
    const hx = 846 + alert * 2, hy = GROUND - 4 - alert * 9;
    dHead.setAttribute("d", `M${f(hx - 5)} ${f(hy + 3)} Q${f(hx - 5)} ${f(hy - 4)} ${f(hx + 1)} ${f(hy - 4)} Q${f(hx + 7)} ${f(hy - 3)} ${f(hx + 9)} ${f(hy + 1)} L${f(hx + 2)} ${f(hy + 4)} Z`);
    dEar.setAttribute("d", `M${f(hx - 2)} ${f(hy - 3)} L${f(hx - 5 + alert)} ${f(hy - 8 - alert * 2)} L${f(hx + 1)} ${f(hy - 4)} Z`);
    const wag = clock - pat < 2.4 ? Math.sin(clock * 22) * 5 : 0;
    dTail.setAttribute("d", `M812 ${GROUND - 3} Q${f(804 + wag * 0.4)} ${f(GROUND - 8 - alert * 4)} ${f(802 + wag)} ${f(GROUND - 2 - alert * 8)}`);

    // supervisor and loader
    const check = smooth(10.0, 10.4, t) * (1 - smooth(11.4, 11.8, t));
    const done = t > 11.0 && t < 15.0;
    sup.update({ x: supX(t), dir: t < 11.8 ? -1 : 1, dt, time, wind: w, look: check, lift: check, tick: done });
    loader.update({ x: loaderX(t), dir: t < 10.8 ? -1 : 1, dt, time, wind: w, holding: t < 10.6 || t > 15.2 });

    // the office screen ticks a beat after the tablet: the record is updated where the order lives
    const oDone = smooth(11.6, 11.9, t) * (1 - smooth(15.2, 15.6, t));
    oTick.setAttribute("d", oDone > 0.5 ? "M1106 231 l3 3 l6 -7" : "");
    rows.setAttribute("opacity", oDone > 0.5 ? "0.25" : "1");
    oHead.setAttribute("cy", f(229 - smooth(11.6, 11.9, t) * (1 - smooth(13, 13.4, t)) * 1));
    const typing = oDone > 0.5 ? 0 : Math.sin(time * 9) * 0.8;
    oArm.draw([[1131, 238], [1126, 243], [1118 + typing, 240.5]], [0.2, 0.4]);

    // the pavement: two workers walk the length of the street, a cyclist rides through each loop
    const wt = time % WALK_LOOP, wx = 1420 - (1620 / WALK_LOOP) * wt;
    walkers.forEach((p, i) => p.update({ x: wx + i * 26, dir: -1, dt, time, wind: w }));
    const cx = -220 + (1660 / LOOP) * t;
    bike.setAttribute("transform", `translate(${f(cx)} ${GROUND})`);
    bikeSpokes.forEach((s) => s.setAttribute("transform", `rotate(${f(((cx / 13) * 180) / Math.PI)})`));
    const th = cx / 13 / 2.2; // crank turns slower than the wheel (gearing)
    const bb: Vec = [18, -14], hip: Vec = [13, -42];
    const ped = (a: number): Vec => [bb[0] + 6 * Math.cos(a), bb[1] + 6 * Math.sin(a)];
    const p1 = ped(th), p2 = ped(th + Math.PI);
    crank.setAttribute("d", `M${f(p1[0])} ${f(p1[1])} L${f(p2[0])} ${f(p2[1])}`);
    rLegNear.draw([hip, joint(hip, p1, 16.5, 16.5, 1), p1], [0.3, 0.8]);
    rLegFar.draw([hip, joint(hip, p2, 16.5, 16.5, 1), p2], [0.3, 0.8]);
  });

  return () => { stop(); svg.remove(); };
}
