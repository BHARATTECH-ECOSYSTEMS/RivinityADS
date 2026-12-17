'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import NextImage from 'next/image'
import {
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import type { MotionValue } from 'motion/react'

export type ArcGalleryItem = {
  title: string
  caption: string
  image: string
}

type ArcGalleryProps = {
  items: readonly ArcGalleryItem[]
  accent: string
  ink: string
  progress?: MotionValue<number> | number
  onFallbackChange?: (fallback: boolean) => void
  onActiveIndexChange?: (index: number) => void
  footerAction?: ReactNode
}

type WebGLResources = {
  program: WebGLProgram
  positionBuffer: WebGLBuffer
  uvBuffer: WebGLBuffer
  textures: Array<WebGLTexture | null>
  images: HTMLImageElement[]
  resizeObserver: ResizeObserver
  handleContextLost: (event: Event) => void
}

const vertexShaderSource = `#version 300 es
in vec2 a_position;
in vec2 a_uv;
uniform vec2 u_center;
uniform vec2 u_size;
uniform float u_rotation;
out vec2 v_uv;

void main() {
  float c = cos(u_rotation);
  float s = sin(u_rotation);
  vec2 rotated = vec2(
    a_position.x * c - a_position.y * s,
    a_position.x * s + a_position.y * c
  );
  gl_Position = vec4(u_center + rotated * u_size, 0.0, 1.0);
  v_uv = a_uv;
}
`

const fragmentShaderSource = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_image;
uniform float u_split;
uniform float u_opacity;
out vec4 outColor;

void main() {
  vec4 color = texture(u_image, v_uv);
  vec4 greenSample = texture(u_image, v_uv + vec2(u_split, 0.0));
  float splitAmount = clamp(u_split * 85.0, 0.0, 0.55);
  color.g = mix(color.g, greenSample.g, splitAmount);
  color.a *= u_opacity;
  outColor = color;
}
`

const SWELL = 0.4
const CURVE = 0.4
const COLOR_SPLIT = 0.5

function createShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Could not allocate a WebGL shader.')

  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) ?? 'Unknown shader compilation error.'
    gl.deleteShader(shader)
    throw new Error(message)
  }
  return shader
}

function createProgram(gl: WebGL2RenderingContext) {
  const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource)
  const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource)
  const program = gl.createProgram()
  if (!program) throw new Error('Could not allocate a WebGL program.')

  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  gl.deleteShader(vertexShader)
  gl.deleteShader(fragmentShader)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) ?? 'Unknown WebGL program link error.'
    gl.deleteProgram(program)
    throw new Error(message)
  }
  return program
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function ArcGallery({
  items,
  accent,
  ink,
  progress,
  onFallbackChange,
  onActiveIndexChange,
  footerAction,
}: ArcGalleryProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wakeRef = useRef<(() => void) | null>(null)
  const dragRef = useRef<{ pointerId: number; x: number; start: number } | null>(null)
  const [fallback, setFallback] = useState(true)
  const [activeIndex, setActiveIndex] = useState(0)
  const reduceMotion = useReducedMotion() ?? false
  const source = useMotionValue(0)
  const offset = useSpring(source, { stiffness: 80, damping: 30, mass: 0.8 })
  const maxOffset = Math.max(0, items.length - 1)

  const reportFallback = useCallback((value: boolean) => {
    setFallback(value)
    onFallbackChange?.(value)
  }, [onFallbackChange])

  useEffect(() => {
    if (progress === undefined) return

    const update = (value: number) => {
      source.set(clamp(value, 0, 1) * maxOffset)
    }

    if (typeof progress === 'number') {
      update(progress)
      return
    }

    update(progress.get())
    return progress.on('change', update)
  }, [maxOffset, progress, source])

  useMotionValueEvent(offset, 'change', (value) => {
    const nextIndex = clamp(Math.round(value), 0, maxOffset)
    setActiveIndex(nextIndex)
    wakeRef.current?.()
  })

  useEffect(() => {
    onActiveIndexChange?.(activeIndex)
  }, [activeIndex, onActiveIndexChange])

  useEffect(() => {
    if (reduceMotion) {
      const frame = window.requestAnimationFrame(() => reportFallback(true))
      return () => window.cancelAnimationFrame(frame)
    }

    const probe = document.createElement('canvas')
    const context = probe.getContext('webgl2')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    const frame = window.requestAnimationFrame(() => reportFallback(!context))
    return () => window.cancelAnimationFrame(frame)
  }, [reduceMotion, reportFallback])

  useEffect(() => {
    if (fallback || reduceMotion) return

    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) {
      const frame = window.requestAnimationFrame(() => reportFallback(true))
      return () => window.cancelAnimationFrame(frame)
    }



    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!gl) {
      reportFallback(true)
      return
    }

    let frame = 0
    let running = false
    let previousOffset = offset.get()
    let previousTime = 0

    try {
      const program = createProgram(gl)
      const positionBuffer = gl.createBuffer()
      const uvBuffer = gl.createBuffer()
      if (!positionBuffer || !uvBuffer) {
        throw new Error('Could not allocate WebGL geometry buffers.')
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      )
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
        gl.STATIC_DRAW,
      )

      const textures = items.map(() => gl.createTexture())
      if (textures.some((texture) => texture === null)) {
        throw new Error('Could not allocate WebGL image textures.')
      }

      const images = items.map((item, index) => {
        const image = new Image()
        image.onload = () => {
          const texture = textures[index]
          if (!texture) return
          const raster = document.createElement('canvas')
          raster.width = image.naturalWidth
          raster.height = image.naturalHeight
          const context = raster.getContext('2d')
          if (!context) {
            console.error(`ArcGallery could not rasterize image: ${item.image}`)
            reportFallback(true)
            return
          }
          context.drawImage(image, 0, 0)
          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, raster)
          if (gl.getError() !== gl.NO_ERROR) {
            console.error(`ArcGallery could not upload image texture: ${item.image}`)
            reportFallback(true)
          }
          wakeRef.current?.()
        }
        image.onerror = () => {
          console.error(`ArcGallery could not load image: ${item.image}`)
          reportFallback(true)
        }
        image.src = item.image
        return image
      })

      const handleContextLost = (event: Event) => {
        event.preventDefault()
        reportFallback(true)
      }
      canvas.addEventListener('webglcontextlost', handleContextLost)

      const resizeObserver = new ResizeObserver(() => wakeRef.current?.())
      resizeObserver.observe(stage)
      const handleResize = () => wakeRef.current?.()
      window.addEventListener('resize', handleResize)
      const initializedResources: WebGLResources = {
        program,
        positionBuffer,
        uvBuffer,
        textures,
        images,
        resizeObserver,
        handleContextLost,
      }
      const positionLocation = gl.getAttribLocation(program, 'a_position')
      const uvLocation = gl.getAttribLocation(program, 'a_uv')
      const centerLocation = gl.getUniformLocation(program, 'u_center')
      const sizeLocation = gl.getUniformLocation(program, 'u_size')
      const rotationLocation = gl.getUniformLocation(program, 'u_rotation')
      const opacityLocation = gl.getUniformLocation(program, 'u_opacity')
      const imageLocation = gl.getUniformLocation(program, 'u_image')
      const splitLocation = gl.getUniformLocation(program, 'u_split')

      const draw = (time: number) => {
        frame = 0
        const currentOffset = offset.get()
        const elapsed = previousTime === 0 ? 16.67 : Math.max(1, time - previousTime)
        const velocity = (currentOffset - previousOffset) / (elapsed / 16.67)
        previousOffset = currentOffset
        previousTime = time

        const rect = stage.getBoundingClientRect()
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
        const width = Math.max(1, Math.round(rect.width * pixelRatio))
        const height = Math.max(1, Math.round(rect.height * pixelRatio))
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width
          canvas.height = height
        }
        gl.viewport(0, 0, width, height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(program)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
        gl.enableVertexAttribArray(positionLocation)
        gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer)
        gl.enableVertexAttribArray(uvLocation)
        gl.vertexAttribPointer(uvLocation, 2, gl.FLOAT, false, 0, 0)

        const cssCardWidth = window.innerWidth < 640
          ? window.innerWidth * 0.82
          : Math.min(window.innerWidth * 0.5, 760)
        const panelHeight = Math.min(cssCardWidth / 1.48, Math.max(0, rect.height - 48))
        const cardWidth = panelHeight * 1.48 * pixelRatio
        const cardHeight = panelHeight * pixelRatio
        const panelGap = window.innerWidth * 0.08 * pixelRatio
        const halfWidth = cardWidth / width
        const halfHeight = cardHeight / height
        gl.uniform2f(sizeLocation, halfWidth, halfHeight)
        gl.uniform1i(imageLocation, 0)
        gl.uniform1f(splitLocation, Math.min(Math.abs(velocity) * 0.012, 0.008) * COLOR_SPLIT)

        items
          .map((_, index) => ({ index, distance: Math.abs(index - currentOffset) }))
          .filter(({ distance }) => distance < 1.01)
          .sort((a, b) => b.distance - a.distance)
          .forEach(({ index, distance }) => {
          const texture = textures[index]
          if (!texture || !images[index].complete || images[index].naturalWidth === 0) return
          const relative = index - currentOffset
          const swell =
            Math.min(Math.abs(velocity) * 0.004, 0.06) * SWELL *
            Math.max(0, 1 - distance * 0.35)
          const scale = Math.max(0.95, 1 - distance * 0.02 + swell)
          const centerX = relative * (2 * (cardWidth + panelGap) / width)
          const centerY = -Math.min(distance * distance * CURVE * 0.1, 0.12)
          gl.uniform2f(centerLocation, centerX, centerY)
          gl.uniform2f(sizeLocation, halfWidth * scale, halfHeight * scale)
          gl.uniform1f(rotationLocation, 0)
          gl.uniform1f(opacityLocation, distance < 0.5 ? 1 : 0.35)
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
          })

        if (Math.abs(velocity) > 0.0003) {
          frame = window.requestAnimationFrame(draw)
        } else {
          running = false
        }
      }

      const wake = () => {
        if (running) return
        running = true
        frame = window.requestAnimationFrame(draw)
      }
      wakeRef.current = wake

      const stopOffsetListener = offset.on('change', wake)
      wake()

      return () => {
        stopOffsetListener()
        window.cancelAnimationFrame(frame)
        running = false
        wakeRef.current = null
        window.removeEventListener('resize', handleResize)
        initializedResources.resizeObserver.disconnect()
        canvas.removeEventListener('webglcontextlost', initializedResources.handleContextLost)
        initializedResources.images.forEach((image) => {
          image.onload = null
          image.onerror = null
        })
        initializedResources.textures.forEach((texture) => {
          if (texture) gl.deleteTexture(texture)
        })
        gl.deleteBuffer(initializedResources.positionBuffer)
        gl.deleteBuffer(initializedResources.uvBuffer)
        gl.deleteProgram(initializedResources.program)
      }
    } catch (error) {
      console.error('ArcGallery WebGL initialization failed.', error)
      reportFallback(true)
    }
  }, [fallback, items, offset, reduceMotion, reportFallback])

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (progress !== undefined || fallback || event.button !== 0) return
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, start: source.get() }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const stage = stageRef.current
    if (!drag || drag.pointerId !== event.pointerId || !stage) return
    const cardWidth = Math.max(1, stage.clientWidth * 0.58)
    const delta = (drag.x - event.clientX) / cardWidth
    source.set(clamp(drag.start + delta, 0, maxOffset))
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    dragRef.current = null
    source.set(clamp(Math.round(offset.get()), 0, maxOffset))
  }

  const style = {
    '--arc-accent': accent,
    '--arc-ink': ink,
  } as CSSProperties

  return (
    <div
      className={fallback ? 'relative w-full' : 'relative flex h-full min-h-0 w-full flex-col'}
      style={style}
    >
      {fallback ? (
        <div className="grid gap-8 pb-8">
          {items.map((item, index) => (
            <figure key={item.title} className="min-w-0">
              <NextImage
                src={item.image}
                alt=""
                width={1480}
                height={1000}
                unoptimized
                loading={index === 0 ? 'eager' : 'lazy'}
                className="block h-auto w-full border border-white/20"
              />
              <figcaption className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">{item.caption}</p>
                </div>
                {index === items.length - 1 && footerAction}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <>
          <div
            ref={stageRef}
            className="relative min-h-0 flex-1 touch-pan-y overflow-hidden"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-hidden="true"
          >
            <canvas ref={canvasRef} className="block size-full" />
          </div>
          <div className="relative z-10 flex min-w-0 shrink-0 items-end justify-between gap-4 pt-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold text-[var(--arc-accent)] sm:text-2xl">
                {items[activeIndex]?.title}
              </h3>
              <p className="mt-1 line-clamp-2 max-w-[60ch] text-sm leading-5 text-[var(--arc-ink)] sm:text-base sm:leading-6">
                {items[activeIndex]?.caption}
              </p>
            </div>
            {footerAction && activeIndex === items.length - 1 && (
              <div className="pointer-events-auto shrink-0">{footerAction}</div>
            )}
          </div>
        </>
      )}
      <ol className="sr-only">
        {items.map((item) => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.caption}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
