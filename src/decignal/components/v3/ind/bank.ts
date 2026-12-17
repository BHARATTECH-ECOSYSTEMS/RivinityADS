// The engine's frame bank (11-12, carriers L5): a sequence's pictures held as downloaded files, and a small window of
// them decoded ahead of the scroll off the main thread (createImageBitmap), so a draw never waits on a decode.
//
// Why: a canvas drawImage of an <img> that is loaded but not yet decoded decodes it there and then, on the main
// thread: 8-15 ms for a 2560 WebP and 20-40 ms for a 2560 AVIF, a dropped frame each time a new picture comes up.
// Decoding everything up front is not an option either (a 2560 x 1440 picture is 14.7 MB decoded; Industries holds
// 217 of them). So the bank keeps every file (about 0.1 MB each) and only the frames round the one on screen as
// bitmaps: AHEAD in the direction of travel, BEHIND the other way, freed beyond KEEP. A draw takes the nearest
// decoded frame; when a fast scroll outruns the decoder it shows the nearest one for a frame or two, never a stall.
//
// One download queue serves every bank on the page, six files at a time. Each bank gets its two end pictures at
// once, so a section reached early is never blank; after that a bank that is being drawn (on screen) goes first,
// then the one made first, which is the hero.

/** a picture under /v3/ at its versioned address, which is cached for good (next.config.ts): the version is a
 *  hash of public/v3, so a changed picture gets a new address and a return visit downloads nothing */
export const asset = (u: string) => {
  const v = process.env.NEXT_PUBLIC_V3_ASSETS;
  if (v && u.startsWith("/v3/")) return `/v3-${v}${u.slice(3)}`;
  // (Q12) the 3D sets' bakes and posters likewise, by a hash of public/hero-real (production builds only)
  const h = process.env.NEXT_PUBLIC_HR_ASSETS;
  return h && u.startsWith("/hero-real/") ? `/hero-real-${h}${u.slice(10)}` : u;
};

type Job = { born: number; begun: () => number; seen: () => number; left: () => boolean; start: (done: () => void) => void };
const jobs: Job[] = [];
const MAX = 6;
let flying = 0;
let born = 0;
// The first screen (JARVIS 11-12: 4 MB or less before the first scroll at 1470): until the visitor first scrolls,
// or the page has sat idle for OPEN_IDLE after load, a sequence on the screen fetches only its two ends and every
// fourth frame (so any position already has a frame no more than two away) and one off it only its ends. Then the
// gate opens and the rest fill in, nearest the screen first.
let open = false;
const OPEN_IDLE = 4000;
const later: (() => void)[] = [];
const unlock = () => {
  if (open) return;
  open = true;
  later.splice(0).forEach((f) => f());
  fill();
};
let armed = false;
const arm = () => {
  if (armed || typeof window === "undefined") return;
  armed = true;
  addEventListener("scroll", unlock, { once: true, passive: true });
  addEventListener("wheel", unlock, { once: true, passive: true });
  addEventListener("touchmove", unlock, { once: true, passive: true });
  const idle = () => window.setTimeout(unlock, OPEN_IDLE);
  if (document.readyState === "complete") idle();
  else addEventListener("load", idle, { once: true });
};
/** runs fn once the first-screen gate has opened (the first scroll, or the page idle OPEN_IDLE after load) */
export const afterGate = (fn: () => void) => {
  arm();
  if (open) fn();
  else later.push(fn);
};

const fill = () => {
  while (flying < MAX) {
    const now = performance.now();
    const rank = (j: Job) => (j.begun() < 2 ? -1e6 : now - j.seen() < 500 ? 0 : 1e6) + j.born;
    let pick: Job | null = null;
    for (const j of jobs) if (j.left() && (!pick || rank(j) < rank(pick))) pick = j;
    if (!pick) return;
    flying++;
    pick.start(() => {
      flying--;
      fill();
    });
  }
};

export type Pic = ImageBitmap | HTMLImageElement;

/** a bank not drawn for this long (its section has left the screen) lets its window go */
const IDLE = 1500;
const pumps = new Set<() => void>();
let sweeping = 0;
const sweep = () => {
  pumps.forEach((p) => p());
  sweeping = pumps.size ? window.setTimeout(sweep, IDLE) : 0;
};

export type Bank = {
  /** the decoded picture of frame i, if it is in the window */
  pic: (i: number) => Pic | undefined;
  /** the nearest decoded frame at or below f (dir -1) or at or above it (dir 1); -1 when none */
  near: (f: number, dir: -1 | 1) => number;
  /** the frame on screen is near f: decode round it, ahead in the direction of travel */
  focus: (f: number) => void;
  /** frame i's file has arrived */
  has: (i: number) => boolean;
  /** every file has arrived */
  complete: () => boolean;
  /** resolves once a frame next to where the sequence stands is decoded (frame 0 until it is first drawn) */
  ready: Promise<void>;
  dispose: () => void;
};

const coarse = () => typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

/** keys: the frames that exist, ascending. onPic: a frame was decoded (a draw may now show something new). */
export function bank(src: (i: number) => string, keys: readonly number[], onPic?: () => void): Bank {
  // phones hold fewer decoded frames (their memory is the tighter limit; their frames are smaller and fewer)
  const AHEAD = coarse() ? 4 : 6;
  const BEHIND = 2;
  const KEEP = coarse() ? 6 : 10;
  const blobs = new Map<number, Blob>();
  const pics = new Map<number, Pic>();
  const busy = new Set<number>();
  const ctl = new AbortController();
  let disposed = false;
  let at = keys[0];
  let dir = 1;
  let decoding = 0;

  // the ends first, then every eighth, fourth, second and the rest, so any scroll position soon has a near frame
  const order: number[] = [];
  for (const step of [keys.length - 1, 8, 4, 2, 1]) {
    for (let i = 0; i < keys.length; i += Math.max(1, step)) if (!order.includes(keys[i])) order.push(keys[i]);
  }
  if (!order.includes(keys[keys.length - 1])) order.push(keys[keys.length - 1]);

  let firstDone: () => void = () => {};
  const ready = new Promise<void>((r) => (firstDone = r));
  let q = 0;
  const asked = new Set<number>();
  let seen = -1e9;

  const decode = async (i: number) => {
    const b = blobs.get(i)!;
    try {
      return await createImageBitmap(b);
    } catch {
      // a browser that cannot make a bitmap of this format still decodes it off the main thread through an <img>
      const im = new Image();
      im.src = URL.createObjectURL(b);
      try {
        await im.decode();
        return im;
      } finally {
        URL.revokeObjectURL(im.src);
      }
    }
  };

  const free = (i: number) => {
    const p = pics.get(i);
    if (p && "close" in p) p.close();
    pics.delete(i);
  };

  // the frames to hold, nearest first, of those whose files have arrived: the one on screen (or the nearest to it
  // while its own file is on the way), then ahead in the direction of travel, then behind
  const wanted = () => {
    const k = keys.findIndex((x) => x >= at);
    const c = k < 0 ? keys.length - 1 : k;
    // a bank not yet drawn, or off the screen for a while, holds only the one frame nearest where it was last
    const idle = performance.now() - seen > IDLE;
    const n = idle ? 1 : AHEAD + BEHIND + 1;
    // a frame behind counts twice its distance, so the window leans ahead
    const out = keys
      .map((x, j) => [x, (j - c) * dir >= 0 ? Math.abs(j - c) : 2 * Math.abs(j - c)] as const)
      .filter(([x]) => blobs.has(x))
      .sort((u, v) => u[1] - v[1])
      .slice(0, n)
      .map(([x]) => x);
    return { c, out, idle };
  };

  const pump = () => {
    if (disposed) return;
    const { c, out, idle } = wanted();
    // ready (the section may show its canvas) once a frame next to where the sequence stands is decoded: before
    // any draw that is frame 0, as before; a section first reached part-way (a jump, or created only when near)
    // stands elsewhere, and waiting for frame 0 there kept its canvas hidden (11-12)
    for (let d = -1; d <= 1; d++) if (pics.has(keys[c + d])) firstDone();
    // free what has fallen out of the window (once idle, all but the one frame it holds, when that is decoded), but
    // never the last frame it could draw while the window's own are still decoding
    const hold = new Set(out);
    let last = -1;
    for (const i of pics.keys()) if (last < 0 || Math.abs(keys.indexOf(i) - c) < Math.abs(keys.indexOf(last) - c)) last = i;
    const windowIn = out.some((o) => pics.has(o));
    for (const i of [...pics.keys()]) {
      if (i === last && !windowIn) continue;
      if (idle ? !hold.has(i) && out.every((o) => pics.has(o)) : Math.abs(keys.indexOf(i) - c) > KEEP) free(i);
    }
    for (const i of out) {
      if (decoding >= 2) return;
      if (pics.has(i) || busy.has(i)) continue;
      busy.add(i);
      decoding++;
      decode(i)
        .then((p) => {
          if (disposed) {
            if ("close" in p) p.close();
            return;
          }
          pics.set(i, p);
          onPic?.();
        })
        .catch(() => {})
        .finally(() => {
          busy.delete(i);
          decoding--;
          pump();
        });
    }
  };

  // before the gate opens: the ends, and every fourth frame while this sequence is on the screen
  const early = () => {
    const on = performance.now() - seen < IDLE;
    for (const x of order) {
      if (asked.has(x)) continue;
      const j = keys.indexOf(x);
      if (j === 0 || j === keys.length - 1 || (on && j % 4 === 0)) return x;
    }
    return -1;
  };

  const job: Job = {
    born: born++,
    begun: () => q,
    seen: () => seen,
    left: () => !disposed && q < order.length && (open || early() >= 0),
    start(done) {
      // on screen, the files round the frame on screen jump the order (a first visit that scrolls straight to the
      // middle of a sequence gets its middle first); otherwise the order: ends, every eighth, fourth, second, rest
      const on = performance.now() - seen < IDLE;
      let i = open ? -1 : early();
      if (open && on) {
        const c = Math.max(0, keys.findIndex((x) => x >= at));
        for (let d = 0; d <= AHEAD * 2 && i < 0; d++) {
          for (const j of [c + d * dir, c - d * dir]) {
            if (i < 0 && j >= 0 && j < keys.length && !asked.has(keys[j])) i = keys[j];
          }
        }
      }
      // only those round the frame on screen go at high priority: the rest must not crowd out the page's own
      // pictures (an <img> asks at low priority, a fetch at high; 11-12 the industry pages' lane strip and How's
      // case photos came up blank behind the frames until this)
      const urgent = on && i >= 0;
      if (i < 0) i = order.find((x) => !asked.has(x))!;
      asked.add(i);
      q++;
      fetch(asset(src(i)), { signal: ctl.signal, priority: urgent || q <= 2 ? "high" : "low" })
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => {
          if (disposed) return;
          blobs.set(i, b);
          pump();
        })
        .catch(() => {})
        .finally(done);
    },
  };
  arm();
  jobs.push(job);
  pumps.add(pump);
  if (!sweeping) sweeping = window.setTimeout(sweep, IDLE);
  fill();

  return {
    ready,
    pic: (i) => pics.get(i),
    near(f, d) {
      let best = -1;
      for (const k of pics.keys()) {
        if (d < 0 ? k <= f && (best < 0 || k > best) : k >= f && (best < 0 || k < best)) best = k;
      }
      return best;
    },
    focus(f) {
      seen = performance.now();
      if (f !== at) {
        dir = f > at ? 1 : -1;
        at = f;
      }
      pump();
    },
    has: (i) => blobs.has(i),
    complete: () => blobs.size >= keys.length,
    dispose() {
      disposed = true;
      ctl.abort();
      jobs.splice(jobs.indexOf(job), 1);
      pumps.delete(pump);
      for (const i of [...pics.keys()]) free(i);
      blobs.clear();
      fill();
    },
  };
}
