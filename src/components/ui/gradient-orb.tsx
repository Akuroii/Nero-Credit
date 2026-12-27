import { useEffect, useMemo, useRef } from "react";
import { subscribeTicker } from "../../lib/ticker";

/**
 * Configuration options for the gradient orb.
 * All fields are optional and fall back to sensible defaults.
 */
export type GradientOrbConfig = {
  /** Hue rotation in degrees applied to all gradient colors. @default 0 */
  hue?: number;
  /** Constant rotation speed of the orb (radians/sec). @default 0.3 */
  rotationSpeed?: number;
  /** Scale of the noise pattern inside the orb. @default 0.65 */
  noiseScale?: number;
  /** Inner radius of the orb glow (0-1). @default 0.1 */
  innerRadius?: number;
  /** Device pixel ratio cap. The orb is a soft glow, so a low cap costs nothing visible. @default 1.25 */
  maxDpr?: number;
};

const defaults: Required<GradientOrbConfig> = {
  hue: 0,
  rotationSpeed: 0.3,
  noiseScale: 0.65,
  innerRadius: 0.1,
  maxDpr: 1.25,
};

/** The orb is slow, soft noise: 30 fps is indistinguishable and halves the shading work. */
const ORB_FPS = 30;

const vertexShader = /* glsl */ `
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// Unchanged from the previous three.js version (same look, same maths).
const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float iTime;
  uniform vec3 iResolution;
  uniform float hue;
  uniform float rot;
  uniform float noiseScale;
  uniform float innerRadius;

  varying vec2 vUv;

  vec3 rgb2yiq(vec3 c) {
    return vec3(
      dot(c, vec3(0.299, 0.587, 0.114)),
      dot(c, vec3(0.596, -0.274, -0.322)),
      dot(c, vec3(0.211, -0.523, 0.312))
    );
  }

  vec3 yiq2rgb(vec3 c) {
    return vec3(
      c.x + 0.956 * c.y + 0.621 * c.z,
      c.x - 0.272 * c.y - 0.647 * c.z,
      c.x - 1.106 * c.y + 1.703 * c.z
    );
  }

  vec3 adjustHue(vec3 color, float hueDeg) {
    float hueRad = radians(hueDeg);
    vec3 yiq = rgb2yiq(color);
    float cosA = cos(hueRad);
    float sinA = sin(hueRad);
    yiq.yz = vec2(yiq.y * cosA - yiq.z * sinA, yiq.y * sinA + yiq.z * cosA);
    return yiq2rgb(yiq);
  }

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
    p3 += dot(p3, p3.yxz + 19.19);
    return -1.0 + 2.0 * fract(vec3(p3.x + p3.y, p3.x + p3.z, p3.y + p3.z) * p3.zyx);
  }

  float snoise3(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    vec4 h = max(0.6 - vec4(dot(d0, d0), dot(d1, d1), dot(d2, d2), dot(d3, d3)), 0.0);
    vec4 n = h * h * h * h * vec4(
      dot(d0, hash33(i)),
      dot(d1, hash33(i + i1)),
      dot(d2, hash33(i + i2)),
      dot(d3, hash33(i + 1.0))
    );
    return dot(vec4(31.316), n);
  }

  vec4 extractAlpha(vec3 colorIn) {
    float a = max(max(colorIn.r, colorIn.g), colorIn.b);
    return vec4(colorIn.rgb / (a + 1e-5), a);
  }

  const vec3 baseColor0 = vec3(0.239, 0.353, 1.0);
  const vec3 baseColor1 = vec3(0.616, 0.0, 1.0);
  const vec3 baseColor2 = vec3(1.0, 0.373, 0.122);
  const vec3 baseColor3 = vec3(0.0, 0.0, 0.0);

  float light1(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * attenuation);
  }

  float light2(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * dist * attenuation);
  }

  vec4 draw(vec2 uv) {
    vec3 color0 = adjustHue(baseColor0, hue);
    vec3 color1 = adjustHue(baseColor1, hue);
    vec3 color2 = adjustHue(baseColor2, hue);
    vec3 color3 = adjustHue(baseColor3, hue);

    float len = length(uv);
    float invLen = len > 0.0 ? 1.0 / len : 0.0;

    float pulse = sin(iTime * 1.5) * 0.02;

    float n0 = snoise3(vec3(uv * noiseScale, iTime * 0.5)) * 0.5 + 0.5;

    float r0 = mix(mix(innerRadius + pulse, 1.0, 0.4), mix(innerRadius + pulse, 1.0, 0.6), n0);

    float d0 = distance(uv, (r0 * invLen) * uv);
    float v0 = light1(1.0, 10.0, d0);
    v0 *= smoothstep(r0 * 1.05, r0, len);
    float cl = cos(atan(uv.y, uv.x) + iTime * 2.0) * 0.5 + 0.5;

    float a = iTime * -1.0;
    vec2 pos = vec2(cos(a), sin(a)) * r0;
    float d = distance(uv, pos);
    float v1 = light2(1.5, 5.0, d);
    v1 *= light1(1.0, 50.0, d0);

    float v2 = smoothstep(1.0, mix(innerRadius, 1.0, n0 * 0.5), len);
    float v3 = smoothstep(innerRadius, mix(innerRadius, 1.0, 0.5), len);

    vec3 col = mix(color1, color2, cl);
    col = mix(col, color0, n0);
    col = mix(color3, col, v0);
    col = (col + v1) * v2 * v3;
    col = clamp(col, 0.0, 1.0);

    return extractAlpha(col);
  }

  void main() {
    vec2 center = iResolution.xy * 0.5;
    float size = min(iResolution.x, iResolution.y);
    vec2 uv = (vUv * iResolution.xy - center) / size * 2.0;

    float s = sin(rot);
    float c = cos(rot);
    uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);

    vec4 col = draw(uv);
    // Premultiplied alpha, composited transparently over the page —
    // no opaque backing plate behind the orb.
    gl_FragColor = vec4(col.rgb * col.a, col.a);
  }
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

interface Gl {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  u: Record<"iTime" | "iResolution" | "hue" | "rot" | "noiseScale" | "innerRadius", WebGLUniformLocation | null>;
}

/** Raw WebGL1, one oversized triangle, premultiplied-alpha canvas. No three.js, no react-three-fiber. */
function createGl(canvas: HTMLCanvasElement): Gl | null {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false, // a full-screen triangle has no edges to antialias
    depth: false,
    stencil: false,
    powerPreference: "low-power", // decoration should never wake the discrete GPU
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, vertexShader);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "position");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  // Same blending the old transparent ShaderMaterial used, so the glow edge looks identical.
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  return {
    gl,
    prog,
    u: { iTime: u("iTime"), iResolution: u("iResolution"), hue: u("hue"), rot: u("rot"), noiseScale: u("noiseScale"), innerRadius: u("innerRadius") },
  };
}

/**
 * Glowing shader orb, rendered with a transparent canvas so it composites
 * directly onto whatever sits behind it (an avatar, a page background).
 *
 * It renders at 30 fps from the shared ticker, only while on screen and not
 * paused (prefers-reduced-motion paints a single still frame).
 */
export function GradientOrb({
  config: configOverrides,
  className = "",
  paused = false,
}: {
  config?: GradientOrbConfig;
  className?: string;
  /** Freezes the animation (prefers-reduced-motion). Off-screen orbs pause themselves. */
  paused?: boolean;
}) {
  const config = useMemo(
    () => ({ ...defaults, ...configOverrides }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configOverrides?.hue, configOverrides?.rotationSpeed, configOverrides?.noiseScale, configOverrides?.innerRadius, configOverrides?.maxDpr],
  );
  const cfg = useRef(config);
  cfg.current = config;

  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!, box = wrap.current!;
    let g = createGl(cv);
    if (!g) {
      // no WebGL: keep a soft coloured ring instead of an empty space
      console.warn('GradientOrb: WebGL unavailable, using CSS fallback');
      box.style.background = 'radial-gradient(circle, transparent 42%, rgba(150,120,255,0.45) 56%, transparent 70%)';
      box.style.filter = `hue-rotate(${cfg.current.hue}deg)`;
      return;
    }
    let visible = true, unsub: (() => void) | null = null, lost = false;
    let rot = 0, t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, cfg.current.maxDpr);
      const w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    };
    const draw = (dt: number) => {
      if (!g || lost) return;
      const { gl, u } = g;
      t += dt;
      rot += Math.min(0.1, dt) * cfg.current.rotationSpeed;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.iTime, t);
      gl.uniform3f(u.iResolution, cv.width, cv.height, cv.width / cv.height);
      gl.uniform1f(u.hue, cfg.current.hue);
      gl.uniform1f(u.rot, rot);
      gl.uniform1f(u.noiseScale, cfg.current.noiseScale);
      gl.uniform1f(u.innerRadius, cfg.current.innerRadius);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const sync = () => {
      const run = visible && !paused && !lost;
      if (run && !unsub) unsub = subscribeTicker((_, dt) => draw(dt), ORB_FPS);
      else if (!run && unsub) { unsub(); unsub = null; }
    };

    resize();
    draw(0.016); // first frame immediately, so a paused orb still shows its still
    const ro = new ResizeObserver(() => { resize(); draw(0); });
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; sync(); }, { rootMargin: "100px" });
    io.observe(box);
    const onLost = (e: Event) => { e.preventDefault(); lost = true; sync(); };
    const onRestored = () => { lost = false; g = createGl(cv); resize(); draw(0); sync(); };
    cv.addEventListener("webglcontextlost", onLost);
    cv.addEventListener("webglcontextrestored", onRestored);
    sync();

    return () => {
      unsub?.();
      ro.disconnect();
      io.disconnect();
      cv.removeEventListener("webglcontextlost", onLost);
      cv.removeEventListener("webglcontextrestored", onRestored);
      g?.gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [paused]);

  return (
    <div ref={wrap} className={`h-full w-full ${className}`}>
      <canvas ref={canvas} className="block h-full w-full" />
    </div>
  );
}

export default GradientOrb;
