import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { cn } from '../../lib/utils';

/**
 * Interactive Particles (VengeanceUI / Bruno Imbrizi WebGL shader architecture)
 * Samples an image into thousands of GPU particles that scatter and coalesce
 * dynamically on scroll approach (`assemblyProgress`), and flow around the cursor
 * via an off-screen TouchTexture.
 */

const SIMPLEX_2D = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
`;

const VERT = /* glsl */ `
precision highp float;

attribute float pindex;
attribute vec3 position;
attribute vec3 offset;
attribute vec2 uv;
attribute float angle;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

uniform float uTime;
uniform float uRandom;
uniform float uDepth;
uniform float uSize;
uniform vec2 uTextureSize;
uniform sampler2D uTexture;
uniform sampler2D uTouch;

varying vec2 vPUv;
varying vec2 vUv;

${SIMPLEX_2D}

float random(float n) {
  return fract(sin(n) * 43758.5453123);
}

void main() {
  vUv = uv;

  vec2 puv = offset.xy / uTextureSize;
  vPUv = puv;

  vec4 colA = texture2D(uTexture, puv);
  float grey = colA.r * 0.21 + colA.g * 0.71 + colA.b * 0.07;

  vec3 displaced = offset;
  displaced.xy += vec2(random(pindex) - 0.5, random(offset.x + pindex) - 0.5) * uRandom;
  float rndz = (random(pindex) + snoise(vec2(pindex * 0.1, uTime * 0.1)));
  displaced.z += rndz * (random(pindex) * 2.0 * uDepth);
  displaced.xy -= uTextureSize * 0.5;

  float t = texture2D(uTouch, puv).r;
  displaced.z += t * 20.0 * rndz;
  displaced.x += cos(angle) * t * 20.0 * rndz;
  displaced.y += sin(angle) * t * 20.0 * rndz;

  float psize = (snoise(vec2(uTime, pindex) * 0.5) + 2.0);
  psize *= max(grey, 0.2);
  psize *= uSize;

  vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
  mvPosition.xyz += position * psize;
  vec4 finalPosition = projectionMatrix * mvPosition;

  gl_Position = finalPosition;
}
`;

const FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vPUv;
varying vec2 vUv;

void main() {
  vec2 uv = vUv;
  vec2 puv = vPUv;

  vec4 colA = texture2D(uTexture, puv);
  float grey = colA.r * 0.21 + colA.g * 0.71 + colA.b * 0.07;

  float radius = 0.5;
  float border = 0.44;
  float dist = radius - distance(uv, vec2(0.5));
  float t = smoothstep(0.0, border, dist);

  float lum = pow(max(grey, 0.001), 0.68);
  vec3 rgb = vec3(0.26 + 0.74 * lum) * uColor;
  float alpha = t * (0.48 + 0.52 * lum) * uOpacity;

  gl_FragColor = vec4(rgb, alpha);
}
`;

class TouchTexture {
  size = 64;
  maxAge = 120;
  radius: number;
  trail: { x: number; y: number; age: number; force: number }[] = [];
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.Texture;

  constructor(radius: number) {
    this.radius = radius;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, this.size, this.size);
    this.texture = new THREE.Texture(this.canvas);
  }

  private easeOutSine(t: number, b: number, c: number, d: number) {
    return c * Math.sin((t / d) * (Math.PI / 2)) + b;
  }

  addTouch(x: number, y: number) {
    let force = 0;
    const last = this.trail[this.trail.length - 1];
    if (last) {
      const dx = last.x - x;
      const dy = last.y - y;
      force = Math.min((dx * dx + dy * dy) * 10000, 1);
    }
    this.trail.push({ x, y, age: 0, force });
  }

  update() {
    this.ctx.fillStyle = 'black';
    this.ctx.fillRect(0, 0, this.size, this.size);
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age++;
      if (this.trail[i].age > this.maxAge) this.trail.splice(i, 1);
    }
    for (const point of this.trail) this.drawTouch(point);
    this.texture.needsUpdate = true;
  }

  private drawTouch(point: { x: number; y: number; age: number; force: number }) {
    const pos = { x: point.x * this.size, y: (1 - point.y) * this.size };
    let intensity: number;
    if (point.age < this.maxAge * 0.3) {
      intensity = this.easeOutSine(point.age / (this.maxAge * 0.3), 0, 1, 1);
    } else {
      intensity = this.easeOutSine(
        1 - (point.age - this.maxAge * 0.3) / (this.maxAge * 0.7),
        0,
        1,
        1,
      );
    }
    intensity *= point.force;
    const radius = this.size * this.radius * intensity;
    const grd = this.ctx.createRadialGradient(pos.x, pos.y, radius * 0.25, pos.x, pos.y, radius);
    grd.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    grd.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    this.ctx.beginPath();
    this.ctx.fillStyle = grd;
    this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }
}

export interface InteractiveParticlesProps {
  src: string;
  className?: string;
  background?: string;
  color?: string;
  /** Target steady-state particle dot size */
  size?: number;
  /** Target steady-state scatter randomness */
  randomness?: number;
  /** Target steady-state z-depth */
  depth?: number;
  /** Live scroll-driven assembly factor (0 = dispersed particle field, 1 = assembled portrait) */
  assemblyProgress?: number;
  touchRadius?: number;
  threshold?: number;
  maxDimension?: number;
  opacity?: number;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software/i.test(name);
  } catch {
    return false;
  }
}

export function InteractiveParticles({
  src,
  className,
  background = '#000000',
  color = '#ffffff',
  size = 1.32,
  randomness = 1.0,
  depth = 2.2,
  assemblyProgress = 1,
  touchRadius = 0.16,
  threshold = 22,
  maxDimension = 240,
  opacity = 0.92,
}: InteractiveParticlesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const wakeRef = useRef<(() => void) | null>(null);

  const targetRef = useRef({
    assemblyProgress,
    color,
    size,
    randomness,
    depth,
    opacity,
  });
  targetRef.current = {
    assemblyProgress,
    color,
    size,
    randomness,
    depth,
    opacity,
  };

  useEffect(() => {
    wakeRef.current?.();
  }, [assemblyProgress, color, size, randomness, depth, opacity]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let disposed = false;

    const getSize = () => ({
      width: Math.max(1, container.clientWidth),
      height: Math.max(1, container.clientHeight),
    });

    let view = getSize();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, view.width / view.height, 1, 10000);
    camera.position.z = 300;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const isSw = detectSoftwareWebGL(renderer);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSw ? 1 : 1.5));
    renderer.setSize(view.width, view.height);

    const effectiveMaxDim = isSw ? Math.min(maxDimension, 84) : maxDimension;
    const swSizeBoost = isSw ? 1.85 : 1.0;
    const clock = new THREE.Clock(true);
    const container3D = new THREE.Object3D();
    scene.add(container3D);

    let fovHeight = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * camera.position.z;
    let imgWidth = 0;
    let imgHeight = 0;
    let object3D: THREE.Mesh | null = null;
    let hitArea: THREE.Mesh | null = null;
    let touch: TouchTexture | null = null;
    let uniforms: Record<string, THREE.IUniform> | null = null;

    // Smoothed live uniform values for fluid scroll-driven cohesion
    const liveState = {
      depth: 42,
      random: 26,
      size: 0.45,
      opacity: 0.92,
    };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let rect = canvas.getBoundingClientRect();

    const onPointerMove = (e: PointerEvent) => {
      if (!hitArea || !touch) return;
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        return;
      }
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(hitArea);
      if (intersects.length > 0 && intersects[0].uv) {
        touch.addTouch(intersects[0].uv.x, intersects[0].uv.y);
        wakeLoop();
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const applyScale = () => {
      if (!object3D || !hitArea || !imgHeight) return;
      const scale = (fovHeight / imgHeight) * 1.04;
      object3D.scale.set(scale, scale, 1);
      hitArea.scale.set(scale, scale, 1);
    };

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(src, (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;

      const image = texture.image as HTMLImageElement;
      const longest = Math.max(image.width, image.height);
      const scaleDown = longest > effectiveMaxDim ? effectiveMaxDim / longest : 1;
      imgWidth = Math.max(1, Math.round(image.width * scaleDown));
      imgHeight = Math.max(1, Math.round(image.height * scaleDown));
      const numPoints = imgWidth * imgHeight;

      const readCanvas = document.createElement('canvas');
      readCanvas.width = imgWidth;
      readCanvas.height = imgHeight;
      const rctx = readCanvas.getContext('2d')!;
      rctx.scale(1, -1);
      rctx.drawImage(image, 0, 0, imgWidth, imgHeight * -1);
      const colors = Float32Array.from(rctx.getImageData(0, 0, imgWidth, imgHeight).data);

      let numVisible = 0;
      for (let i = 0; i < numPoints; i++) {
        const r = colors[i * 4];
        const g = colors[i * 4 + 1];
        const b = colors[i * 4 + 2];
        const lum = r * 0.21 + g * 0.71 + b * 0.07;
        if (lum > threshold) numVisible++;
      }

      const initAssembly = targetRef.current.assemblyProgress;
      liveState.depth = 42 - (42 - targetRef.current.depth) * initAssembly;
      liveState.random = 26 - (26 - targetRef.current.randomness) * initAssembly;
      liveState.size = (0.45 + (targetRef.current.size - 0.45) * initAssembly) * swSizeBoost;
      liveState.opacity = targetRef.current.opacity;

      uniforms = {
        uTime: { value: 0 },
        uRandom: { value: liveState.random },
        uDepth: { value: liveState.depth },
        uSize: { value: liveState.size },
        uOpacity: { value: liveState.opacity },
        uTextureSize: { value: new THREE.Vector2(imgWidth, imgHeight) },
        uTexture: { value: texture },
        uTouch: { value: null },
        uColor: { value: new THREE.Color(targetRef.current.color) },
      };

      const material = new THREE.RawShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader: FRAG,
        depthTest: false,
        transparent: true,
      });

      const geometry = new THREE.InstancedBufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(4 * 3), 3);
      positions.setXYZ(0, -0.5, 0.5, 0.0);
      positions.setXYZ(1, 0.5, 0.5, 0.0);
      positions.setXYZ(2, -0.5, -0.5, 0.0);
      positions.setXYZ(3, 0.5, -0.5, 0.0);
      geometry.setAttribute('position', positions);

      const uvs = new THREE.BufferAttribute(new Float32Array(4 * 2), 2);
      uvs.setXY(0, 0.0, 0.0);
      uvs.setXY(1, 1.0, 0.0);
      uvs.setXY(2, 0.0, 1.0);
      uvs.setXY(3, 1.0, 1.0);
      geometry.setAttribute('uv', uvs);
      geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 2, 3, 1]), 1));

      const indices = new Uint16Array(numVisible);
      const offsets = new Float32Array(numVisible * 3);
      const angles = new Float32Array(numVisible);

      for (let i = 0, j = 0; i < numPoints; i++) {
        const r = colors[i * 4];
        const g = colors[i * 4 + 1];
        const b = colors[i * 4 + 2];
        const lum = r * 0.21 + g * 0.71 + b * 0.07;
        if (lum <= threshold) continue;
        offsets[j * 3 + 0] = i % imgWidth;
        offsets[j * 3 + 1] = Math.floor(i / imgWidth);
        indices[j] = i;
        angles[j] = Math.random() * Math.PI;
        j++;
      }

      geometry.setAttribute('pindex', new THREE.InstancedBufferAttribute(indices, 1, false));
      geometry.setAttribute('offset', new THREE.InstancedBufferAttribute(offsets, 3, false));
      geometry.setAttribute('angle', new THREE.InstancedBufferAttribute(angles, 1, false));

      object3D = new THREE.Mesh(geometry, material);
      container3D.add(object3D);

      const hitGeo = new THREE.PlaneGeometry(imgWidth, imgHeight, 1, 1);
      const hitMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        depthTest: false,
      });
      hitMat.visible = false;
      hitArea = new THREE.Mesh(hitGeo, hitMat);
      container3D.add(hitArea);

      touch = new TouchTexture(touchRadius);
      uniforms.uTouch.value = touch.texture;
      applyScale();
      renderer.render(scene, camera);
      wakeLoop();
    });

    const applySize = () => {
      view = getSize();
      camera.aspect = view.width / view.height;
      camera.updateProjectionMatrix();
      fovHeight = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * camera.position.z;
      renderer.setSize(view.width, view.height);
      rect = canvas.getBoundingClientRect();
      applyScale();
      wakeLoop();
    };

    const resizeObserver = new ResizeObserver(applySize);
    resizeObserver.observe(container);
    window.addEventListener('resize', applySize);

    let isInViewport = true;
    let rafId = 0;
    let timeoutId = 0;
    let running = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const scheduleNext = (cb: () => void) => {
      if (disposed || !isInViewport || document.hidden) {
        running = false;
        return;
      }
      if (isSw) {
        timeoutId = window.setTimeout(cb, 85);
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const renderFrame = () => {
      if (disposed || !isInViewport || document.hidden) {
        running = false;
        return;
      }
      const delta = Math.min(clock.getDelta(), 0.08);

      if (touch) touch.update();
      let settled = false;
      if (uniforms) {
        settled = true;
        const tgt = targetRef.current;
        const p = Math.max(0, Math.min(1, tgt.assemblyProgress));
        const targetDepth = 42 - (42 - tgt.depth) * p;
        const targetRandom = 26 - (26 - tgt.randomness) * p;
        const targetSize = (0.45 + (tgt.size - 0.45) * p) * swSizeBoost;

        const lerpAlpha = reducedMotion ? 1 : isSw ? 0.65 : 1 - Math.exp(-delta * 9.0);
        liveState.depth += (targetDepth - liveState.depth) * lerpAlpha;
        liveState.random += (targetRandom - liveState.random) * lerpAlpha;
        liveState.size += (targetSize - liveState.size) * lerpAlpha;
        liveState.opacity += (tgt.opacity - liveState.opacity) * lerpAlpha;

        if (
          Math.abs(targetDepth - liveState.depth) < 0.08 &&
          Math.abs(targetRandom - liveState.random) < 0.06 &&
          Math.abs(targetSize - liveState.size) < 0.02
        ) {
          liveState.depth = targetDepth;
          liveState.random = targetRandom;
          liveState.size = targetSize;
          liveState.opacity = tgt.opacity;
        } else {
          settled = false;
        }

        uniforms.uDepth.value = liveState.depth;
        uniforms.uRandom.value = liveState.random;
        uniforms.uSize.value = liveState.size;
        uniforms.uOpacity.value = liveState.opacity;
        (uniforms.uColor.value as THREE.Color).set(tgt.color);
        if (!reducedMotion) {
          uniforms.uTime.value += delta;
        }
      }
      rect = canvas.getBoundingClientRect();
      renderer.render(scene, camera);

      const hasTouchTrail = !!touch && touch.trail.length > 0;
      if (isSw && uniforms && settled && !hasTouchTrail) {
        running = false;
        return;
      }
      scheduleNext(renderFrame);
    };

    function wakeLoop() {
      if (disposed || !isInViewport || document.hidden) return;
      if (!running) {
        running = true;
        clock.getDelta();
        renderFrame();
      }
    }

    wakeRef.current = wakeLoop;

    const io = new IntersectionObserver(
      ([entry]) => {
        isInViewport = entry.isIntersecting;
        if (isInViewport) {
          wakeLoop();
        } else {
          running = false;
          if (rafId) cancelAnimationFrame(rafId);
          if (timeoutId) clearTimeout(timeoutId);
        }
      },
      { rootMargin: '220px' },
    );
    const onVisChange = () => {
      if (!document.hidden && isInViewport) {
        wakeLoop();
      } else {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        if (timeoutId) clearTimeout(timeoutId);
      }
    };
    io.observe(container);
    document.addEventListener('visibilitychange', onVisChange);
    wakeLoop();

    return () => {
      disposed = true;
      running = false;
      wakeRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', applySize);
      resizeObserver.disconnect();
      if (object3D) {
        object3D.geometry.dispose();
        const mat = object3D.material as THREE.RawShaderMaterial;
        const tex = mat.uniforms?.uTexture?.value as THREE.Texture | undefined;
        tex?.dispose();
        mat.dispose();
      }
      if (hitArea) {
        hitArea.geometry.dispose();
        (hitArea.material as THREE.Material).dispose();
      }
      if (touch) touch.texture.dispose();
      renderer.dispose();
    };
  }, [src, touchRadius, threshold, maxDimension]);

  return (
    <div
      ref={containerRef}
      data-testid="interactive-particles"
      className={cn('relative h-full w-full overflow-hidden', className)}
      style={{ background }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

export default InteractiveParticles;
