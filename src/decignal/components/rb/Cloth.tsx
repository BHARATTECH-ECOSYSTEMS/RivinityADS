"use client";

import { useEffect } from "react";

/**
 * The cloth button (walkthrough 11-23 F1: "match the Lume Stitches hover exactly").
 *
 * Every `.rb-btn` is drawn as a felt pillow on a canvas that bleeds PAD px past the pill, the way the reference
 * does it: a height field (an upholstered volume from the edge inward), lit from the top left, with a fibre nap.
 * While the pointer is over it the cloth is pulled toward the pointer and gathers there (a broad mound with a
 * small dimple and a few soft folds around it), the label is printed on the cloth so it bends with it, and a
 * press sinks a pocket and sends a ripple across. On leave it eases back flat.
 *
 * One shared WebGL context renders every button (browsers cap contexts), each frame is copied into the button's
 * own 2D canvas, and nothing runs while no button is moving. Without WebGL, or with reduced motion, the CSS pill
 * stays as it was.
 */

const PAD = 24;

const VERT = `attribute vec2 a;varying vec2 vUv;void main(){vUv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform vec2 uSize, uRes, uPtr;
uniform float uPad, uRad, uHover, uPress, uTime;
uniform vec3 uDye;
uniform sampler2D uInk, uNap;
uniform vec4 uWave[4];

float pill(vec2 p){
  float r = min(uRad, min(uSize.x, uSize.y) * .5);
  vec2 q = abs(p - uSize * .5) - (uSize * .5 - r);
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
float g2(vec2 d, float s){ return exp(-dot(d, d) / s); }

// a pressed pocket and a ring of cloth running out from each click
float ripple(vec2 p){
  float h = 0.;
  for (int i = 0; i < 4; i++) {
    vec4 w = uWave[i];
    float age = uTime - w.z;
    if (w.w > 0. && age >= 0. && age < 3.) {
      float d = length(p - w.xy);
      float front = age * 110.;
      float ring = exp(-pow((d - front) / 14., 2.));
      float fade = exp(-age * 2.8) * exp(-d / (uSize.x + uSize.y));
      h += sin((d - front) * .22) * ring * fade * uSize.y * .055;
      h -= exp(-d * d / 220.) * exp(-age * 12.) * uSize.y * .045;
    }
  }
  return h;
}

// where the cloth under screen point p came from: dragged toward the pointer, more the nearer it is
vec2 drag(vec2 p){
  vec2 c = uPtr / uSize * 2. - 1.;
  vec2 d = (p - uPtr) / vec2(uSize.y * .65, uSize.y * .43);
  float near = exp(-dot(d, d) * 1.3) * uHover;
  vec2 pull = vec2(c.x * .55, c.y) * uSize.y * .24 * near;
  pull.y += uHover * uSize.y * .028 * exp(-dot(d, d) * 1.3) * sin((p.y - uPtr.y) / uSize.y * 5.);
  pull.y += ripple(p) * .44;
  return pull;
}

float height(vec2 p){
  float inside = max(-pill(p), 0.);
  vec2 q = clamp(p / uSize, 0., 1.);
  float z = uSize.y * .155 * sqrt(max(0., 1. - exp(-inside / (uSize.y * .12))));
  z += uSize.y * .023 * sin(q.x * 3.14159) * sin(q.y * 3.14159);
  float hem = 1. - exp(-inside / (uSize.y * .045));
  vec2 r = (p - uPtr) / uSize.y;
  // gathers around the pointer: three soft folds, a broad mound, a small dimple under the fingertip
  float folds = -.75 * g2((r - vec2(-.19, .09)) / vec2(.21, .16), 1.)
                -.55 * g2((r - vec2(.16, -.12)) / vec2(.17, .19), 1.)
                -.40 * g2((r - vec2(.10, .20)) / vec2(.24, .14), 1.);
  z += uHover * .65 * folds * uSize.y * .12 * hem;
  z += uHover * uSize.y * (.105 * g2(r, .15) - .65 * .08 * g2(r, .025)) * hem;
  z -= uPress * uSize.y * .07 * g2(r, .027) * hem;
  z += ripple(p) * hem;
  return z;
}

float nap(vec2 p){ return texture2D(uNap, p / 330.).r; }

void main(){
  vec2 s = vUv * uRes - vec2(uPad);
  vec2 c = s - drag(s);
  c = s - drag(c);
  float d = pill(c);
  float cover = 1. - smoothstep(-.7, .7, d);
  float shade = exp(-max(pill(c - vec2(0., uSize.y * .035)), 0.) / max(2., uSize.y * .035)) * .25 * .36;
  if (cover < .001) { gl_FragColor = vec4(vec3(.015, .018, .03) * shade, shade); return; }

  float h = height(c);
  float e = max(.25, uSize.y / 450.);
  float hx = (height(c + vec2(e, 0.)) - height(c - vec2(e, 0.))) / (2. * e);
  float hy = (height(c + vec2(0., e)) - height(c - vec2(0., e))) / (2. * e);
  float n = nap(c);
  float nx = (nap(c + vec2(.6, 0.)) - nap(c - vec2(.6, 0.))) * .7;
  float ny = (nap(c + vec2(0., .6)) - nap(c - vec2(0., .6))) * .7;
  vec3 macro = normalize(vec3(-hx, -hy, 1.));
  vec3 nrm = normalize(vec3(-hx - nx * .85, -hy - ny * .85, 1.));
  vec3 L = normalize(vec3(-.35, -.7, .75));
  float dif = max(dot(nrm, L), 0.);
  float occ = 0.;
  for (int i = 1; i <= 5; i++) {
    float t = float(i) * uSize.y * .025;
    occ = max(occ, smoothstep(.4, 1.25, (height(c + L.xy * t) - h) / t) * .32);
  }
  float light = (.23 + dif * .73) * (1. - occ);
  float pile = (n - .5) * .7;
  light *= 1. + pile * 1.6;
  float rim = pow(1. - max(macro.z, 0.), 2.);
  float top = smoothstep(-.1, .8, dot(macro, L));
  vec3 col = uDye * light + uDye * rim * (.12 + top * .7);
  col += vec3(.13, .19, .30) * pow(dif, 9.) * .1 * (.7 + n * .3);
  float y = c.y / uSize.y;
  col *= 1. - exp(-pow((d + uSize.y * .023) / (uSize.y * .009), 2.)) * .14 * smoothstep(.45, .95, y);
  col += uDye * exp(-pow((d + uSize.y * .018) / (uSize.y * .007), 2.)) * smoothstep(.65, .95, y) * .38;

  // the label is printed on the cloth: it moves with the drag and shifts a touch on fold slopes
  vec2 pp = s - (s - c) - vec2(hx, hy) * uSize.y * .008;
  vec2 tp = pp / uSize;
  vec4 ink = texture2D(uInk, clamp(tp, 0., 1.));
  if (tp.x < 0. || tp.y < 0. || tp.x > 1. || tp.y > 1.) ink = vec4(0.);
  float inkLight = mix(1., pow(clamp(light + pile * .3, .16, 1.22), .45), .85);
  float inkCover = ink.a * (1. - max(0., .4 - n) * .7 * .85 * .65);
  col = mix(col, ink.rgb * inkLight, inkCover);
  float a = max(cover, shade);
  gl_FragColor = vec4(clamp(col, 0., 1.) * a, a);
}`;

type Wave = { x: number; y: number; t: number };
type B = {
  el: HTMLElement;
  cv: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  w: number;
  h: number;
  dye: number[];
  hover: number;
  hoverTo: number;
  press: number;
  pressTo: number;
  px: number;
  py: number;
  tx: number;
  ty: number;
  waves: Wave[];
  dirty: boolean;
};

/** A small repeating fibre texture: short matted strokes at every angle, grey around the middle. */
function napCanvas() {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  x.fillStyle = "rgb(128,128,128)";
  x.fillRect(0, 0, S, S);
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const px = r() * S;
    const py = r() * S;
    const a = r() * Math.PI * 2;
    const l = 2 + r() * 7;
    const v = r() < 0.5 ? 255 : 0;
    x.strokeStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.1})`;
    x.lineWidth = 0.6 + r() * 0.9;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        x.beginPath();
        x.moveTo(px + ox, py + oy);
        x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l);
        x.stroke();
      }
  }
  return c;
}

/** Any CSS colour (oklch, color(), rgb) to linear 0..1 sRGB channels, through a 1px canvas. */
const rgb = (s: string) => {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = s;
  x.fillRect(0, 0, 1, 1);
  return Array.from(x.getImageData(0, 0, 1, 1).data.slice(0, 3)).map((v) => v / 255);
};

export function Cloth() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const glc = document.createElement("canvas");
    const gl = glc.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const sh = (t: number, src: string) => {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, src);
      gl.compileShader(o);
      return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U: Record<string, WebGLUniformLocation | null> = {};
    const u = (n: string) => (n in U ? U[n] : (U[n] = gl.getUniformLocation(prog, n)));
    const tex = (unit: number, wrap: number) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    tex(1, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, napCanvas());
    const inkTex = tex(0, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u("uInk"), 0);
    gl.uniform1i(u("uNap"), 1);

    const dpr = Math.min(2, devicePixelRatio || 1);
    const all = new Map<HTMLElement, B>();
    let raf = 0;
    let last = 0;

    /** The label (text and arrow) drawn where the DOM puts it, into a texture the size of the pill. */
    const letter = (b: B) => {
      const { el, ink } = b;
      ink.width = Math.ceil(b.w * dpr);
      ink.height = Math.ceil(b.h * dpr);
      const x = ink.getContext("2d")!;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, b.w, b.h);
      const box = el.getBoundingClientRect();
      const sx = b.w / box.width;
      const sy = b.h / box.height;
      const cs = getComputedStyle(el);
      const col = el.dataset.ink || cs.color;
      x.fillStyle = col;
      x.strokeStyle = col;
      x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      x.textBaseline = "alphabetic";
      for (const n of el.childNodes) {
        if (n.nodeType === 3 && n.textContent?.trim()) {
          const r = document.createRange();
          r.selectNodeContents(n);
          const rr = r.getBoundingClientRect();
          const m = x.measureText(n.textContent.trim());
          const base = (rr.top - box.top) * sy + (rr.height * sy + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
          x.fillText(n.textContent.trim(), (rr.left - box.left) * sx, base);
        } else if (n instanceof SVGElement) {
          const rr = n.getBoundingClientRect();
          const k = rr.width / 24;
          x.save();
          x.translate((rr.left - box.left) * sx, (rr.top - box.top) * sy);
          x.scale(k, k);
          x.lineWidth = 1.75;
          x.lineCap = "round";
          x.lineJoin = "round";
          x.beginPath();
          x.moveTo(5, 12);
          x.lineTo(19, 12);
          x.moveTo(12, 5);
          x.lineTo(19, 12);
          x.lineTo(12, 19);
          x.stroke();
          x.restore();
        }
      }
    };

    const fit = (b: B) => {
      const w = b.el.offsetWidth;
      const h = b.el.offsetHeight;
      if (!w || !h) return false;
      if (w !== b.w || h !== b.h || !b.ink.width) {
        b.w = w;
        b.h = h;
        b.cv.width = Math.ceil((w + PAD * 2) * dpr);
        b.cv.height = Math.ceil((h + PAD * 2) * dpr);
        letter(b);
      }
      return true;
    };

    const draw = (b: B, now: number) => {
      if (!fit(b)) return;
      const W = b.cv.width;
      const H = b.cv.height;
      if (glc.width < W || glc.height < H) {
        glc.width = Math.max(glc.width, W);
        glc.height = Math.max(glc.height, H);
      }
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, inkTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b.ink);
      gl.uniform2f(u("uSize"), b.w, b.h);
      gl.uniform2f(u("uRes"), b.w + PAD * 2, b.h + PAD * 2);
      gl.uniform2f(u("uPtr"), b.px, b.py);
      gl.uniform1f(u("uPad"), PAD);
      gl.uniform1f(u("uRad"), Math.min(40, b.h / 2));
      gl.uniform1f(u("uHover"), b.hover);
      gl.uniform1f(u("uPress"), b.press);
      gl.uniform1f(u("uTime"), now / 1000);
      gl.uniform3fv(u("uDye"), b.dye);
      const wv = new Float32Array(16);
      b.waves.slice(-4).forEach((w, i) => wv.set([w.x, w.y, w.t, 1], i * 4));
      gl.uniform4fv(u("uWave[0]"), wv);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const x = b.cv.getContext("2d")!;
      x.clearRect(0, 0, W, H);
      // the GL canvas is drawn bottom-up into its own top-left W x H region
      x.drawImage(glc, 0, glc.height - H, W, H, 0, 0, W, H);
      b.dirty = false;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min((now - (last || now - 16)) / 1000, 0.05);
      last = now;
      let more = false;
      for (const b of all.values()) {
        if (!b.el.isConnected) {
          all.delete(b.el);
          continue;
        }
        const before = b.hover + b.press + b.px + b.py + b.waves.length;
        b.hover += (b.hoverTo - b.hover) * (1 - Math.exp(-dt * (b.hoverTo ? 10 : 8)));
        b.press += (b.pressTo - b.press) * (1 - Math.exp(-dt * 22));
        b.px += (b.tx - b.px) * (1 - Math.exp(-dt * 18));
        b.py += (b.ty - b.py) * (1 - Math.exp(-dt * 18));
        b.waves = b.waves.filter((w) => now / 1000 - w.t < 2.9);
        const moving =
          Math.abs(b.hover - b.hoverTo) > 0.001 || Math.abs(b.press - b.pressTo) > 0.001 || Math.abs(b.px - b.tx) > 0.1 || Math.abs(b.py - b.ty) > 0.1 || b.waves.length > 0;
        if (moving || b.dirty || before !== b.hover + b.press + b.px + b.py + b.waves.length) draw(b, now);
        if (moving) more = true;
      }
      if (more) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const attach = (el: HTMLElement) => {
      if (all.has(el)) return;
      // a remount (strict mode, fast refresh) finds the pill mid-way back from transparent: settle it first
      el.style.transition = "none";
      const cs = getComputedStyle(el);
      const cv = document.createElement("canvas");
      cv.className = "rb-cloth";
      cv.setAttribute("aria-hidden", "true");
      const b: B = { el, cv, ink: document.createElement("canvas"), w: 0, h: 0, dye: rgb(cs.backgroundColor), hover: 0, hoverTo: 0, press: 0, pressTo: 0, px: 0, py: 0, tx: 0, ty: 0, waves: [], dirty: true };
      el.dataset.ink = cs.color;
      el.prepend(cv);
      el.dataset.cloth = "";
      all.set(el, b);
      b.tx = b.px = el.offsetWidth / 2;
      b.ty = b.py = el.offsetHeight / 2;
      wake();
    };
    const scan = () => document.querySelectorAll<HTMLElement>(".rb-btn:not([data-cloth])").forEach(attach);

    const local = (b: B, e: PointerEvent) => {
      const r = b.el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * b.w, ((e.clientY - r.top) / r.height) * b.h];
    };
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".rb-btn[data-cloth]") ?? null;
      for (const b of all.values()) {
        if (b.el === el) {
          const [x, y] = local(b, e);
          if (!b.hoverTo) {
            b.px = x;
            b.py = y;
          }
          b.tx = x;
          b.ty = y;
          b.hoverTo = e.pointerType === "mouse" ? 1 : 0;
        } else b.hoverTo = 0;
      }
      wake();
    };
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".rb-btn[data-cloth]");
      const b = el && all.get(el);
      if (!b) return;
      const [x, y] = local(b, e);
      b.px = b.tx = x;
      b.py = b.ty = y;
      b.pressTo = 1;
      b.waves = [...b.waves.slice(-3), { x, y, t: performance.now() / 1000 }];
      wake();
    };
    const onUp = () => {
      for (const b of all.values()) b.pressTo = 0;
      wake();
    };
    const onOut = () => {
      for (const b of all.values()) b.hoverTo = 0;
      wake();
    };
    const ro = new ResizeObserver((es) => {
      for (const e of es) {
        const b = all.get(e.target as HTMLElement);
        if (b) {
          b.ink.width = 0;
          b.dirty = true;
        }
      }
      wake();
    });
    scan();
    for (const el of all.keys()) ro.observe(el);
    let mt = 0;
    const mo = new MutationObserver(() => {
      clearTimeout(mt);
      mt = window.setTimeout(() => {
        const before = new Set(all.keys());
        scan();
        for (const el of all.keys()) if (!before.has(el)) ro.observe(el);
      }, 120);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    // the label font arrives after first paint: print the labels again once fonts are ready
    document.fonts?.ready.then(() => {
      for (const b of all.values()) {
        b.ink.width = 0;
        b.dirty = true;
      }
      wake();
    });
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("pointerup", onUp, { passive: true });
    addEventListener("pointercancel", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onOut);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(mt);
      mo.disconnect();
      ro.disconnect();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("pointerleave", onOut);
      for (const b of all.values()) {
        b.cv.remove();
        delete b.el.dataset.cloth;
        b.el.style.removeProperty("transition");
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);
  return null;
}
