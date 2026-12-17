'use client'

import { useEffect, useRef } from 'react'
import { reduced } from './kit'

const VERT = `#version 300 es
in vec2 p;
out vec2 vUv;
void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`

type Props = {
  frag: string
  className?: string
  /** image drawn into sampler uImg (optional) */
  image?: string
  /** device-pixel cap; thin lines want the full ratio */
  dprCap?: number
}

/**
 * One full-screen WebGL2 pass. Runs only while on screen, draws a single
 * still frame under reduced motion, and leaves the CSS background showing if
 * WebGL is unavailable.
 */
/** drawing-buffer pixel budget per shader canvas (see size()) */
const MAX_PX = 2_000_000

export function Shader({ frag, className = '', image, dprCap = 2 }: Props) {
  const cv = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<[number, number]>([0.5, 0.5])

  useEffect(() => {
    const c = cv.current
    if (!c) return
    const gl = c.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
    if (!gl) return
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s))
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag))
    gl.linkProgram(prog)
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const uT = gl.getUniformLocation(prog, 'uT')
    const uR = gl.getUniformLocation(prog, 'uR')
    const uM = gl.getUniformLocation(prog, 'uM')
    const uA = gl.getUniformLocation(prog, 'uA')

    let ready = !image
    let alive = true
    if (image) {
      const tex = gl.createTexture()
      const img = new Image()
      img.onload = () => {
        if (!alive) return
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.uniform1f(uA, img.width / img.height)
        ready = true
        draw(performance.now())
      }
      img.src = image
    }

    const size = () => {
      // The fragment shader runs once per pixel per frame, so a tall section
      // (the process contour is ~1400×3500 CSS px: 5M px at 1x, 20M at 2x)
      // drops scroll frames. Cap the drawing buffer at MAX_PX; the browser
      // scales the canvas up, and small canvases keep their full ratio.
      const area = Math.max(1, c.clientWidth * c.clientHeight)
      const d = Math.min(dprCap, window.devicePixelRatio || 1, Math.sqrt(MAX_PX / area))
      c.width = Math.max(1, Math.round(c.clientWidth * d))
      c.height = Math.max(1, Math.round(c.clientHeight * d))
      gl.viewport(0, 0, c.width, c.height)
    }
    const draw = (t: number) => {
      if (!ready) return
      gl.uniform1f(uT, t / 1000)
      gl.uniform2f(uR, c.width, c.height)
      gl.uniform2f(uM, pointer.current[0], pointer.current[1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    size()
    const still = reduced()
    let raf = 0
    let on = false
    const loop = (t: number) => {
      draw(t)
      if (on) raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting && !still
      cancelAnimationFrame(raf)
      if (on) raf = requestAnimationFrame(loop)
      else draw(performance.now())
    })
    io.observe(c)
    const ro = new ResizeObserver(() => {
      size()
      draw(performance.now())
    })
    ro.observe(c)
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      pointer.current = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', move)
      // free GPU objects but keep the context: a dev double-mount reuses this canvas
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
    }
  }, [frag, image, dprCap])

  return <canvas ref={cv} className={`rl-shader ${className}`} aria-hidden="true" />
}

/** Topographic contour lines over slow noise, drawn like pencil on the green. */
export const CONTOUR = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform float uT;
uniform vec2 uR;
vec2 h(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
float n(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(h(i), f), dot(h(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(h(i + vec2(0, 1)), f - vec2(0, 1)), dot(h(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
void main(){
  vec2 p = vUv * vec2(uR.x / uR.y, 1.0) * 2.2;
  float t = uT * 0.025;
  float f = n(p + vec2(t, -t * 0.6)) * 0.65 + n(p * 2.1 - t) * 0.3 + n(p * 4.3 + t) * 0.05;
  float k = 14.0;
  float v = f * k;
  float w = fwidth(v);
  float d = abs(fract(v - 0.5) - 0.5) / max(w, 1e-4);
  float line = 1.0 - clamp(d - 0.6, 0.0, 1.0);
  // every fifth line a little heavier, like an index contour
  float idx = mod(floor(v + 0.5), 5.0) < 0.5 ? 1.0 : 0.0;
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float a = line * (0.085 + idx * 0.06) * (0.75 + grain * 0.5);
  o = vec4(vec3(0.78, 0.92, 0.8) * a, a);
}`

/**
 * Fluted glass: vertical ribs refract a console screenshot that drifts
 * slowly sideways; the pointer bends the ribs a little.
 */
export const FLUTED = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform float uT;
uniform vec2 uR;
uniform vec2 uM;
uniform float uA;
uniform sampler2D uImg;
void main(){
  float ribs = max(14.0, uR.x / 46.0);
  float x = vUv.x * ribs;
  float cell = fract(x) - 0.5;
  float bend = cell * (0.55 + 0.25 * (1.0 - distance(vUv, uM)));
  vec2 uv = vUv;
  uv.x = (floor(x) + 0.5 + bend) / ribs;
  float aspect = uR.x / uR.y;
  vec2 tuv = vec2(uv.x * aspect / uA * 0.9 + uT * 0.012, 1.0 - (uv.y * 0.92 + 0.04));
  vec3 col = textureLod(uImg, tuv, 2.2).rgb;
  col = mix(col, vec3(0.06, 0.07, 0.06), 0.84);
  float edge = smoothstep(0.42, 0.5, abs(cell));
  col += edge * 0.035;
  col -= (1.0 - abs(cell) * 2.0) * 0.02;
  o = vec4(col, 1.0);
}`
