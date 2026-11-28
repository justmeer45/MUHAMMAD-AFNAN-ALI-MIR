import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  clientToNdc,
  createLiquidTrailState,
  LIQUID_REVEAL_PARAMS,
  recordLiquidPointerMove,
  stepLiquidTrailFrame,
} from '../utils/portfolioLogic';

export interface LiquidRevealCutoutProps {
  /** Full-color character cutout PNG with alpha transparency */
  colorSrc: string;
  /** Optional fallback B&W image URL if WebGL is unavailable */
  fallbackSrc?: string;
  /** True while the hero stage is active/visible so the loop pauses when hidden or in case/fullscreen */
  active: boolean;
  /** CSS class matching .ld-cut */
  className?: string;
}

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

function buildFragmentShader(samples: number): string {
  return `
precision highp float;

#define SAMPLES ${samples}

varying vec2 vUv;

uniform sampler2D uColorTex;
uniform sampler2D uBwTex;
uniform float uHasBwTex;
uniform sampler2D uNoiseTex;

uniform vec2 uViewport;
uniform float uAspect;
uniform vec4 uCanvasRect; // (left, top, width, height) in viewport CSS px

uniform vec2 uTrail[SAMPLES];
uniform vec2 uTrailMin;
uniform vec2 uTrailMax;

uniform float uPace;
uniform float uGateStart;
uniform float uGateWidth;
uniform float uRadius;
uniform float uTaper;
uniform float uLength;
uniform float uThreshold;
uniform float uEdge;
uniform float uWarp;
uniform float uWarpScale;
uniform float uTime;

// Distance from point p to capsule segment a -> b, mapped to soft radial falloff [0..1]
float revealSegment(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  float dist = length(pa - ba * h);
  float norm = clamp(1.0 - dist / max(r, 0.0001), 0.0, 1.0);
  return norm * norm * (3.0 - 2.0 * norm);
}

// Evaluates the noise-warped capsule chain along the cursor trail in aspect-corrected screen NDC
float revealCursorTrail(vec2 ndc) {
  float gate = smoothstep(uGateStart, uGateStart + uGateWidth, uPace);
  if (gate <= 0.0001) {
    return 0.0;
  }

  // Aspect-corrected screen space so the brush stays round regardless of viewport aspect ratio
  vec2 p = vec2(ndc.x * uAspect, ndc.y);

  // Bounding-box early-out on GPU
  if (p.x < uTrailMin.x || p.x > uTrailMax.x || p.y < uTrailMin.y || p.y > uTrailMax.y) {
    return 0.0;
  }

  // Two scrolling tileable noise lookups at different scales and directions
  vec2 nUv1 = p * (uWarpScale * 0.34) + vec2(uTime * 0.19, -uTime * 0.14);
  vec2 nUv2 = p * (uWarpScale * 0.68) + vec2(-uTime * 0.23, uTime * 0.21);
  vec2 n1 = texture2D(uNoiseTex, nUv1).rg * 2.0 - 1.0;
  vec2 n2 = texture2D(uNoiseTex, nUv2).ba * 2.0 - 1.0;
  vec2 warpOffset = (n1 * 0.65 + n2 * 0.35) * (uWarp * 0.11);

  vec2 warpedPoint = p + warpOffset;

  float span = max(uLength * float(SAMPLES - 1), 1.0);
  float trail = 0.0;

  for (int i = 0; i < SAMPLES - 1; i++) {
    float fi = float(i);
    if (fi >= span) {
      break;
    }
    vec2 a = vec2(uTrail[i].x * uAspect, uTrail[i].y);
    vec2 b = vec2(uTrail[i + 1].x * uAspect, uTrail[i + 1].y);
    float weight = pow(max(0.0, 1.0 - fi / span), uTaper);
    float segRadius = uRadius * (0.38 + 0.62 * weight);
    float seg = revealSegment(warpedPoint, a, b, segRadius) * weight;
    trail = max(trail, seg);
  }

  // Hard liquid threshold so the edge reads as a crisp, fluid boundary rather than a blurry airbrush
  return smoothstep(uThreshold - uEdge, uThreshold + uEdge, trail) * gate;
}

void main() {
  // Flip Y for image texture sampling
  vec2 texUv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 tex = texture2D(uColorTex, texUv);

  if (tex.a <= 0.001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Grayscale base computed from original monochrome plate (or dot(tex.rgb, luma))
  float gray = uHasBwTex > 0.5
    ? dot(texture2D(uBwTex, texUv).rgb, vec3(0.299, 0.587, 0.114))
    : dot(tex.rgb, vec3(0.299, 0.587, 0.114));
  vec3 bw = vec3(gray);

  // Convert fragment UV inside the cutout box to viewport screen-space NDC [-1..1]
  vec2 fragClient = vec2(
    uCanvasRect.x + vUv.x * uCanvasRect.z,
    uCanvasRect.y + (1.0 - vUv.y) * uCanvasRect.w
  );
  vec2 ndc = vec2(
    (fragClient.x / max(uViewport.x, 1.0)) * 2.0 - 1.0,
    -((fragClient.y / max(uViewport.y, 1.0)) * 2.0 - 1.0)
  );

  float mask = revealCursorTrail(ndc);
  vec3 finalRgb = mix(bw, tex.rgb, mask);
  gl_FragColor = vec4(finalRgb, tex.a);
}
`;
}

/**
 * Generates a seamless tileable 128x128 RGBA organic multi-octave value noise texture
 * for repeat-wrapped liquid boundary warping.
 */
function createSeamlessNoiseData(size = 128): Uint8Array {
  const data = new Uint8Array(size * size * 4);

  const hash = (x: number, y: number, seed: number): number => {
    const px = ((x % size) + size) % size;
    const py = ((y % size) + size) % size;
    let h = (px * 374761393 + py * 668265263 + seed * 1442695041) | 0;
    h = ((h ^ (h >>> 13)) * 1274126177) | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  const smoothNoise = (u: number, v: number, freq: number, seed: number): number => {
    const x = u * freq;
    const y = v * freq;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const wrap = (val: number) => ((val % freq) + freq) % freq;
    const n00 = hash(wrap(x0), wrap(y0), seed);
    const n10 = hash(wrap(x0 + 1), wrap(y0), seed);
    const n01 = hash(wrap(x0), wrap(y0 + 1), seed);
    const n11 = hash(wrap(x0 + 1), wrap(y0 + 1), seed);

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  const fbm = (u: number, v: number, seed: number): number => {
    const v1 = smoothNoise(u, v, 4, seed);
    const v2 = smoothNoise(u, v, 8, seed + 17);
    const v3 = smoothNoise(u, v, 16, seed + 31);
    return v1 * 0.55 + v2 * 0.3 + v3 * 0.15;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(fbm(u, v, 1) * 255);
      data[idx + 1] = Math.round(fbm(u, v, 2) * 255);
      data[idx + 2] = Math.round(fbm(u, v, 3) * 255);
      data[idx + 3] = Math.round(fbm(u, v, 4) * 255);
    }
  }

  return data;
}

const LiquidRevealCutout = forwardRef<HTMLElement, LiquidRevealCutoutProps>(
  function LiquidRevealCutout(
    { colorSrc, fallbackSrc, active, className = 'ld-cut' },
    forwardedRef,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const fallbackImgRef = useRef<HTMLImageElement | null>(null);
    const [webglFailed, setWebglFailed] = useState(false);
    const activeRef = useRef(active);
    activeRef.current = active;

    useImperativeHandle(
      forwardedRef,
      () => (webglFailed ? fallbackImgRef.current! : canvasRef.current!),
      [webglFailed],
    );

    useEffect(() => {
      if (webglFailed) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const isTablet = window.innerWidth <= 1024 && window.innerWidth > 640;
      const isMobile = window.innerWidth <= 640;
      const samples = isTablet || isMobile ? 44 : LIQUID_REVEAL_PARAMS.trailSamples;

      const dprCap = isMobile ? 1 : isTablet ? 1.25 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      // Base layout dimensions of .ld-cut (1440 x 956.25)
      canvas.width = Math.round(1440 * dpr);
      canvas.height = Math.round(956.25 * dpr);

      const gl =
        canvas.getContext('webgl', {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: false,
          preserveDrawingBuffer: false,
        }) ||
        (canvas.getContext('experimental-webgl', {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: false,
        }) as WebGLRenderingContext | null);

      if (!gl) {
        setWebglFailed(true);
        return;
      }

      const compileShader = (type: number, src: string): WebGLShader | null => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const fs = compileShader(gl.FRAGMENT_SHADER, buildFragmentShader(samples));
      if (!vs || !fs) {
        setWebglFailed(true);
        return;
      }

      const program = gl.createProgram();
      if (!program) {
        setWebglFailed(true);
        return;
      }
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        setWebglFailed(true);
        return;
      }
      gl.useProgram(program);

      // Full-quad geometry
      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW,
      );

      const aPosition = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(aPosition);
      gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

      // Seamless repeat-wrapped noise texture
      const noiseTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, noiseTex);
      const noiseData = createSeamlessNoiseData(128);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        128,
        128,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        noiseData,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Character cutout texture
      const colorTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, colorTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Original B&W plate texture for 1:1 grayscale luminance at rest
      const bwTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bwTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 255]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Uniform locations
      const uColorTex = gl.getUniformLocation(program, 'uColorTex');
      const uBwTex = gl.getUniformLocation(program, 'uBwTex');
      const uHasBwTex = gl.getUniformLocation(program, 'uHasBwTex');
      const uNoiseTex = gl.getUniformLocation(program, 'uNoiseTex');
      const uViewport = gl.getUniformLocation(program, 'uViewport');
      const uAspect = gl.getUniformLocation(program, 'uAspect');
      const uCanvasRect = gl.getUniformLocation(program, 'uCanvasRect');
      const uTrail = gl.getUniformLocation(program, 'uTrail[0]');
      const uTrailMin = gl.getUniformLocation(program, 'uTrailMin');
      const uTrailMax = gl.getUniformLocation(program, 'uTrailMax');
      const uPace = gl.getUniformLocation(program, 'uPace');
      const uGateStart = gl.getUniformLocation(program, 'uGateStart');
      const uGateWidth = gl.getUniformLocation(program, 'uGateWidth');
      const uRadius = gl.getUniformLocation(program, 'uRadius');
      const uTaper = gl.getUniformLocation(program, 'uTaper');
      const uLength = gl.getUniformLocation(program, 'uLength');
      const uThreshold = gl.getUniformLocation(program, 'uThreshold');
      const uEdge = gl.getUniformLocation(program, 'uEdge');
      const uWarp = gl.getUniformLocation(program, 'uWarp');
      const uWarpScale = gl.getUniformLocation(program, 'uWarpScale');
      const uTime = gl.getUniformLocation(program, 'uTime');

      gl.uniform1i(uColorTex, 0);
      gl.uniform1i(uNoiseTex, 1);
      gl.uniform1i(uBwTex, 2);
      gl.uniform1f(uHasBwTex, 0.0);
      gl.uniform1f(uGateStart, LIQUID_REVEAL_PARAMS.paceThreshold);
      gl.uniform1f(uGateWidth, LIQUID_REVEAL_PARAMS.paceRamp);
      gl.uniform1f(uLength, LIQUID_REVEAL_PARAMS.trailLength);
      gl.uniform1f(uThreshold, LIQUID_REVEAL_PARAMS.revealThreshold);
      gl.uniform1f(uEdge, LIQUID_REVEAL_PARAMS.revealEdge);
      gl.uniform1f(uWarp, LIQUID_REVEAL_PARAMS.revealWarp);
      gl.uniform1f(uWarpScale, LIQUID_REVEAL_PARAMS.revealWarpScale);

      const trailState = createLiquidTrailState(samples);
      let textureLoaded = false;
      let disposed = false;
      let rafId = 0;
      const startTime = performance.now();

      const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const coarsePointerQuery = window.matchMedia('(hover: none) and (pointer: coarse)');

      const renderFrame = (now: number) => {
        if (disposed || !textureLoaded) return;

        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const aspect = vw / vh;
        const rect = canvas.getBoundingClientRect();

        const isStatic = reducedMotionQuery.matches || coarsePointerQuery.matches;
        const uniforms = isStatic
          ? {
              pace: 0,
              radius: LIQUID_REVEAL_PARAMS.trailRadius * LIQUID_REVEAL_PARAMS.trailIdleScale,
              taper: LIQUID_REVEAL_PARAMS.trailTaper * LIQUID_REVEAL_PARAMS.trailTaperIdle,
              activeSpan: 1,
              gate: 0,
              trailMin: [10, 10] as [number, number],
              trailMax: [-10, -10] as [number, number],
            }
          : stepLiquidTrailFrame(trailState, aspect, {
              ...LIQUID_REVEAL_PARAMS,
              trailSamples: samples,
            });

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.uniform2f(uViewport, vw, vh);
        gl.uniform1f(uAspect, aspect);
        gl.uniform4f(uCanvasRect, rect.left, rect.top, rect.width, rect.height);
        gl.uniform2fv(uTrail, trailState.trail);
        gl.uniform2f(uTrailMin, uniforms.trailMin[0], uniforms.trailMin[1]);
        gl.uniform2f(uTrailMax, uniforms.trailMax[0], uniforms.trailMax[1]);
        gl.uniform1f(uPace, uniforms.pace);
        gl.uniform1f(uRadius, uniforms.radius);
        gl.uniform1f(uTaper, uniforms.taper);
        gl.uniform1f(
          uTime,
          ((now - startTime) * 0.001) * LIQUID_REVEAL_PARAMS.revealSpeed,
        );

        gl.drawArrays(gl.TRIANGLES, 0, 6);

        canvas.dataset.pace = uniforms.pace.toFixed(3);
        canvas.dataset.gate = uniforms.gate.toFixed(3);
      };

      const tick = (now: number) => {
        rafId = 0;
        if (disposed) return;
        renderFrame(now);
        // Keep looping while trail is active and tab/hero are visible; sleep at rest (0 CPU when idle)
        if (
          !document.hidden &&
          activeRef.current &&
          !reducedMotionQuery.matches &&
          !coarsePointerQuery.matches &&
          (trailState.pace > 0.0005 ||
            Math.hypot(
              trailState.rawX - trailState.smoothedX,
              trailState.rawY - trailState.smoothedY,
            ) > 0.0005)
        ) {
          rafId = requestAnimationFrame(tick);
        }
      };

      const ensureLoop = () => {
        if (
          !disposed &&
          !rafId &&
          textureLoaded &&
          !document.hidden &&
          activeRef.current &&
          !reducedMotionQuery.matches &&
          !coarsePointerQuery.matches
        ) {
          rafId = requestAnimationFrame(tick);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (
          disposed ||
          document.hidden ||
          !activeRef.current ||
          reducedMotionQuery.matches ||
          coarsePointerQuery.matches
        ) {
          return;
        }
        const [ndcX, ndcY] = clientToNdc(
          e.clientX,
          e.clientY,
          window.innerWidth,
          window.innerHeight,
        );
        recordLiquidPointerMove(trailState, ndcX, ndcY);
        ensureLoop();
      };

      const onVisibilityChange = () => {
        if (document.hidden && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (!document.hidden && activeRef.current) {
          renderFrame(performance.now());
        }
      };

      // Load full-color character cutout image
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, colorTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        textureLoaded = true;
        renderFrame(performance.now());
      };
      img.onerror = () => {
        if (!disposed) setWebglFailed(true);
      };
      img.src = colorSrc;

      if (fallbackSrc) {
        const bwImg = new Image();
        bwImg.crossOrigin = 'anonymous';
        bwImg.onload = () => {
          if (disposed) return;
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, bwTex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bwImg);
          gl.uniform1f(uHasBwTex, 1.0);
          if (textureLoaded) {
            renderFrame(performance.now());
          }
        };
        bwImg.src = fallbackSrc;
      }

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('visibilitychange', onVisibilityChange);

      return () => {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        gl.deleteTexture(colorTex);
        gl.deleteTexture(bwTex);
        gl.deleteTexture(noiseTex);
        gl.deleteBuffer(quadBuf);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      };
    }, [colorSrc, fallbackSrc, webglFailed]);

    if (webglFailed) {
      return (
        <img
          ref={fallbackImgRef}
          className={className}
          src={fallbackSrc || colorSrc}
          style={{ filter: 'grayscale(100%)' }}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
        />
      );
    }

    return (
      <canvas
        ref={canvasRef}
        data-testid="liquid-reveal-cutout"
        className={className}
        aria-hidden="true"
      />
    );
  },
);

export default LiquidRevealCutout;
