import type { TransitionType } from '../types/editor';

/**
 * Lightweight WebGL GLSL Transitions Engine (gl-transitions compatible math).
 * Renders all 20+ smooth ease-in-out shader transitions with motion blur on GPU,
 * and falls back gracefully if WebGL is unavailable in the browser.
 */

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Shared GLSL helpers + switch by uType integer
const FRAG_SRC = `
precision mediump float;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform float uProgress;
uniform float uAspect;
uniform int uType;
varying vec2 vUv;

float easeInOut(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 sampleClamped(sampler2D tex, vec2 uv) {
  return texture2D(tex, clamp(uv, 0.0, 1.0));
}

vec4 dirBlur(sampler2D tex, vec2 uv, vec2 dir, float amt) {
  if (amt < 0.0005) return sampleClamped(tex, uv);
  vec4 acc = vec4(0.0);
  acc += sampleClamped(tex, uv - dir * amt * 1.0) * 0.14;
  acc += sampleClamped(tex, uv - dir * amt * 0.5) * 0.22;
  acc += sampleClamped(tex, uv) * 0.28;
  acc += sampleClamped(tex, uv + dir * amt * 0.5) * 0.22;
  acc += sampleClamped(tex, uv + dir * amt * 1.0) * 0.14;
  return acc;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float p = easeInOut(uProgress);
  float mid = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
  vec4 cFrom = sampleClamped(uFrom, uv);
  vec4 cTo = sampleClamped(uTo, uv);

  // 1: fade (crossfade)
  if (uType == 1) {
    gl_FragColor = mix(cFrom, cTo, p);
    return;
  }

  // 2: fadeblack
  if (uType == 2) {
    if (p < 0.5) gl_FragColor = mix(cFrom, vec4(0.0, 0.0, 0.0, 1.0), p * 2.0);
    else gl_FragColor = mix(vec4(0.0, 0.0, 0.0, 1.0), cTo, (p - 0.5) * 2.0);
    return;
  }

  // 3: slide / slide-left (with motion blur)
  if (uType == 3) {
    float x = uv.x + p;
    float mb = mid * 0.032;
    gl_FragColor = x < 1.0
      ? dirBlur(uFrom, vec2(x, uv.y), vec2(1.0, 0.0), mb)
      : dirBlur(uTo, vec2(x - 1.0, uv.y), vec2(1.0, 0.0), mb);
    return;
  }

  // 4: slide-right (with motion blur)
  if (uType == 4) {
    float x = uv.x - p;
    float mb = mid * 0.032;
    gl_FragColor = x > 0.0
      ? dirBlur(uFrom, vec2(x, uv.y), vec2(1.0, 0.0), mb)
      : dirBlur(uTo, vec2(x + 1.0, uv.y), vec2(1.0, 0.0), mb);
    return;
  }

  // 5: slide-up (with motion blur)
  if (uType == 5) {
    float y = uv.y + p;
    float mb = mid * 0.032;
    gl_FragColor = y < 1.0
      ? dirBlur(uFrom, vec2(uv.x, y), vec2(0.0, 1.0), mb)
      : dirBlur(uTo, vec2(uv.x, y - 1.0), vec2(0.0, 1.0), mb);
    return;
  }

  // 6: slide-down (with motion blur)
  if (uType == 6) {
    float y = uv.y - p;
    float mb = mid * 0.032;
    gl_FragColor = y > 0.0
      ? dirBlur(uFrom, vec2(uv.x, y), vec2(0.0, 1.0), mb)
      : dirBlur(uTo, vec2(uv.x, y + 1.0), vec2(0.0, 1.0), mb);
    return;
  }

  // 7: zoom in
  if (uType == 7) {
    vec2 center = vec2(0.5);
    vec2 uvF = (uv - center) / (1.0 + p * 0.65) + center;
    vec2 uvT = (uv - center) / (0.6 + p * 0.4) + center;
    float mb = mid * 0.02;
    gl_FragColor = mix(
      dirBlur(uFrom, uvF, normalize(uv - center + 0.0001), mb),
      dirBlur(uTo, uvT, normalize(uv - center + 0.0001), mb * 0.5),
      p
    );
    return;
  }

  // 8: zoom-out
  if (uType == 8) {
    vec2 center = vec2(0.5);
    vec2 uvF = (uv - center) * (1.0 + p * 0.7) + center;
    vec2 uvT = (uv - center) * (1.4 - p * 0.4) + center;
    gl_FragColor = mix(sampleClamped(uFrom, uvF), sampleClamped(uTo, uvT), p);
    return;
  }

  // 9: wipe / curtain
  if (uType == 9) {
    float edge = p * 1.15 - 0.075;
    float d = uv.x * 0.88 + uv.y * 0.12;
    float mask = smoothstep(edge - 0.05, edge + 0.05, d);
    gl_FragColor = mix(cTo, cFrom, mask);
    return;
  }

  // 10: whippan (fast whip pan with strong horizontal motion blur)
  if (uType == 10) {
    float shift = p;
    float mb = mid * 0.085;
    float x = uv.x + shift;
    vec4 col = x < 1.0
      ? dirBlur(uFrom, vec2(x, uv.y), vec2(1.0, 0.0), mb)
      : dirBlur(uTo, vec2(x - 1.0, uv.y), vec2(1.0, 0.0), mb);
    gl_FragColor = col;
    return;
  }

  // 11: glitch
  if (uType == 11) {
    float strength = mid;
    float block = floor(uv.y * 18.0);
    float noise = rand(vec2(block, floor(uProgress * 14.0))) - 0.5;
    float disp = noise * 0.14 * strength;
    vec2 guv = vec2(uv.x + disp, uv.y);
    float split = 0.03 * strength;
    vec4 a = vec4(
      sampleClamped(uFrom, guv + vec2(split, 0.0)).r,
      sampleClamped(uFrom, guv).g,
      sampleClamped(uFrom, guv - vec2(split, 0.0)).b,
      1.0
    );
    vec4 b = vec4(
      sampleClamped(uTo, guv + vec2(split, 0.0)).r,
      sampleClamped(uTo, guv).g,
      sampleClamped(uTo, guv - vec2(split, 0.0)).b,
      1.0
    );
    float scan = 0.94 + 0.06 * sin(uv.y * 260.0);
    gl_FragColor = mix(a, b, smoothstep(0.35, 0.65, p + noise * 0.25)) * scan;
    return;
  }

  // 12: flash / light leak
  if (uType == 12) {
    vec4 base = mix(cFrom, cTo, p);
    float leak = pow(mid, 1.5);
    vec3 warm = vec3(1.0, 0.92, 0.78) * (0.4 + 0.6 * smoothstep(1.0, 0.0, length(uv - vec2(0.5 + (p - 0.5) * 0.4, 0.45))));
    gl_FragColor = vec4(clamp(base.rgb + warm * leak * 0.95, 0.0, 1.0), 1.0);
    return;
  }

  // 13: zoomblur (cross zoom radial motion blur)
  if (uType == 13) {
    vec2 center = vec2(0.5);
    vec2 toCenter = center - uv;
    float strength = mid * 0.16;
    vec4 acc = vec4(0.0);
    float total = 0.0;
    for (int i = 0; i < 8; i++) {
      float f = float(i) / 7.0;
      float w = 1.0 - f * 0.5;
      vec2 suv = uv + toCenter * f * strength;
      acc += mix(sampleClamped(uFrom, suv), sampleClamped(uTo, suv), p) * w;
      total += w;
    }
    gl_FragColor = acc / total;
    return;
  }

  // 14: spin / rotation
  if (uType == 14) {
    vec2 c = uv - 0.5;
    float ang = (p < 0.5 ? p : p - 1.0) * 3.14159265 * 0.8;
    float scale = 1.0 + mid * 0.35;
    float cs = cos(ang);
    float sn = sin(ang);
    vec2 ruv = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs) * scale + 0.5;
    vec2 ruvTo = vec2(c.x * cs + c.y * sn, -c.x * sn + c.y * cs) * scale + 0.5;
    float mb = mid * 0.025;
    gl_FragColor = p < 0.5
      ? mix(dirBlur(uFrom, ruv, vec2(0.7, 0.7), mb), dirBlur(uTo, ruvTo, vec2(-0.7, 0.7), mb), p * 0.4)
      : mix(dirBlur(uFrom, ruv, vec2(0.7, 0.7), mb), dirBlur(uTo, ruvTo, vec2(-0.7, 0.7), mb), 0.4 + (p - 0.5) * 1.2);
    return;
  }

  // 15: blur transition
  if (uType == 15) {
    float r = mid * 0.022;
    vec4 a = (dirBlur(uFrom, uv, vec2(1.0, 0.0), r) + dirBlur(uFrom, uv, vec2(0.0, 1.0), r)) * 0.5;
    vec4 b = (dirBlur(uTo, uv, vec2(1.0, 0.0), r) + dirBlur(uTo, uv, vec2(0.0, 1.0), r)) * 0.5;
    gl_FragColor = mix(a, b, p);
    return;
  }

  // 16: lumafade (luminance keyed dissolve)
  if (uType == 16) {
    float lum = dot(cFrom.rgb, vec3(0.299, 0.587, 0.114));
    float mask = smoothstep(p - 0.14, p + 0.14, lum);
    gl_FragColor = mix(cTo, cFrom, mask);
    return;
  }

  // 17: morph / silky fluid melt
  if (uType == 17) {
    float e = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
    float bell = sin(e * 3.14159265);
    float softMid = bell * bell;

    // Very gentle low-frequency silk flow (no harsh ripples)
    float waveAmt = softMid * 0.022;
    float nx = sin(uv.y * 3.8 + e * 2.4) * 0.7 + sin(uv.y * 7.2 - uv.x * 2.8 + e * 3.2) * 0.3;
    float ny = cos(uv.x * 3.4 - e * 2.2) * 0.7 + cos(uv.x * 6.8 + uv.y * 2.6 - e * 3.0) * 0.3;
    vec2 flow = vec2(nx, ny) * waveAmt;

    // Subtle slow breathing zoom
    vec2 centered = uv - 0.5;
    float zoomA = 1.0 - e * 0.026;
    float zoomB = 1.0 + (1.0 - e) * 0.026;
    vec2 uvA = centered * zoomA + 0.5 + flow * e;
    vec2 uvB = centered * zoomB + 0.5 - flow * (1.0 - e);

    // Ultra-soft 5-tap micro-softening only at peak transformation
    vec2 softOff = vec2(0.0022 * softMid / max(0.5, uAspect), 0.0022 * softMid);
    vec4 a = (
      sampleClamped(uFrom, uvA) * 0.52 +
      sampleClamped(uFrom, uvA + vec2(softOff.x, 0.0)) * 0.12 +
      sampleClamped(uFrom, uvA - vec2(softOff.x, 0.0)) * 0.12 +
      sampleClamped(uFrom, uvA + vec2(0.0, softOff.y)) * 0.12 +
      sampleClamped(uFrom, uvA - vec2(0.0, softOff.y)) * 0.12
    );
    vec4 b = (
      sampleClamped(uTo, uvB) * 0.52 +
      sampleClamped(uTo, uvB + vec2(softOff.x, 0.0)) * 0.12 +
      sampleClamped(uTo, uvB - vec2(softOff.x, 0.0)) * 0.12 +
      sampleClamped(uTo, uvB + vec2(0.0, softOff.y)) * 0.12 +
      sampleClamped(uTo, uvB - vec2(0.0, softOff.y)) * 0.12
    );

    // Gentle luminance-guided dissolve so lights & shadows flow smoothly
    float lumA = dot(a.rgb, vec3(0.299, 0.587, 0.114));
    float lumB = dot(b.rgb, vec3(0.299, 0.587, 0.114));
    float blendField = (lumA - lumB) * 0.08 * softMid + (nx * 0.025 * softMid);
    float mask = clamp(smoothstep(0.0, 1.0, e + blendField), 0.0, 1.0);
    gl_FragColor = mix(a, b, mask);
    return;
  }

  // 18: mask-circle
  if (uType == 18) {
    vec2 d = (uv - 0.5) * vec2(uAspect, 1.0);
    float dist = length(d);
    float maxR = length(vec2(0.5 * uAspect, 0.5)) * 1.05;
    float mask = smoothstep(p * maxR + 0.03, p * maxR - 0.03, dist);
    gl_FragColor = mix(cFrom, cTo, mask);
    return;
  }

  // 19: mask-diamond
  if (uType == 19) {
    vec2 d = abs(uv - 0.5) * vec2(uAspect, 1.0);
    float dist = d.x + d.y;
    float maxR = (0.5 * uAspect + 0.5) * 1.06;
    float mask = smoothstep(p * maxR + 0.04, p * maxR - 0.04, dist);
    gl_FragColor = mix(cFrom, cTo, mask);
    return;
  }

  // 20: pagecurl / flip 3D
  if (uType == 20) {
    float flipX = abs(1.0 - p * 2.0);
    float safeX = max(0.02, flipX);
    float ux = (uv.x - 0.5) / safeX + 0.5;
    if (ux < 0.0 || ux > 1.0) {
      gl_FragColor = vec4(0.04, 0.05, 0.08, 1.0);
      return;
    }
    vec4 col = p < 0.5 ? sampleClamped(uFrom, vec2(ux, uv.y)) : sampleClamped(uTo, vec2(ux, uv.y));
    float shade = 0.55 + 0.45 * safeX;
    float highlight = (1.0 - safeX) * 0.25 * smoothstep(0.0, 0.12, abs(ux - 0.5));
    gl_FragColor = vec4(col.rgb * shade + highlight, 1.0);
    return;
  }

  // 21: pixelate / mosaic
  if (uType == 21) {
    float blocks = mix(180.0, 12.0, pow(mid, 0.85));
    vec2 grid = vec2(blocks * uAspect, blocks);
    vec2 puv = floor(uv * grid) / grid;
    gl_FragColor = mix(sampleClamped(uFrom, puv), sampleClamped(uTo, puv), p);
    return;
  }

  gl_FragColor = mix(cFrom, cTo, p);
}
`;

const TRANSITION_TYPE_CODE: Record<TransitionType, number> = {
  auto: 0,
  fade: 1,
  fadeblack: 2,
  slide: 3,
  'slide-right': 4,
  'slide-up': 5,
  'slide-down': 6,
  zoom: 7,
  'zoom-out': 8,
  wipe: 9,
  whippan: 10,
  glitch: 11,
  flash: 12,
  zoomblur: 13,
  spin: 14,
  blur: 15,
  lumafade: 16,
  morph: 17,
  'mask-circle': 18,
  'mask-diamond': 19,
  pagecurl: 20,
  pixelate: 21,
};

interface WebGLTransitionContext {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  texFrom: WebGLTexture;
  texTo: WebGLTexture;
  uProgress: WebGLUniformLocation | null;
  uAspect: WebGLUniformLocation | null;
  uType: WebGLUniformLocation | null;
}

let glState: WebGLTransitionContext | null = null;
let glDisabled = false;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('GLSL shader error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function getWebGLContext(): WebGLTransitionContext | null {
  if (glDisabled || typeof document === 'undefined') return null;
  if (glState) return glState;

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) {
      glDisabled = true;
      return null;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      glDisabled = true;
      return null;
    }

    const program = gl.createProgram();
    if (!program) {
      glDisabled = true;
      return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      glDisabled = true;
      return null;
    }

    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const texFrom = createTexture(gl);
    const texTo = createTexture(gl);
    if (!texFrom || !texTo) {
      glDisabled = true;
      return null;
    }

    gl.uniform1i(gl.getUniformLocation(program, 'uFrom'), 0);
    gl.uniform1i(gl.getUniformLocation(program, 'uTo'), 1);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      glState = null;
    });

    glState = {
      canvas,
      gl,
      program,
      texFrom,
      texTo,
      uProgress: gl.getUniformLocation(program, 'uProgress'),
      uAspect: gl.getUniformLocation(program, 'uAspect'),
      uType: gl.getUniformLocation(program, 'uType'),
    };
    return glState;
  } catch {
    glDisabled = true;
    return null;
  }
}

export function isWebGLTransitionAvailable(): boolean {
  return getWebGLContext() !== null;
}

/**
 * Renders a GPU-accelerated GLSL transition between two prepared frame canvases.
 * Returns true if rendered via WebGL, false so caller can run Canvas2D fallback.
 */
export function renderWebGLTransition(
  targetCtx: CanvasRenderingContext2D,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  transition: TransitionType,
  progress: number,
  width: number,
  height: number
): boolean {
  const code = TRANSITION_TYPE_CODE[transition];
  if (!code) return false;
  const ctxState = getWebGLContext();
  if (!ctxState) return false;

  const { canvas, gl, program, texFrom, texTo, uProgress, uAspect, uType } = ctxState;
  try {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texFrom);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fromCanvas);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texTo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, toCanvas);

    if (uProgress) gl.uniform1f(uProgress, Math.max(0, Math.min(1, progress)));
    if (uAspect) gl.uniform1f(uAspect, width / Math.max(1, height));
    if (uType) gl.uniform1i(uType, code);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    targetCtx.drawImage(canvas, 0, 0, width, height);
    return true;
  } catch {
    return false;
  }
}
