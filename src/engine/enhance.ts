/**
 * PriBha 360 Enhancer — a GPU pipeline that turns a phone photo sphere / 360-camera panorama
 * into a crisp 4K (4096×2048) or 8K (8192×4096) equirectangular image.
 *
 *   1. fit     – any panorama is fitted onto a 2:1 equirect canvas (partial panoramas get soft fill)
 *   2. lanczos – separable Lanczos-3 resampling to the target size (wraps horizontally at the 360° seam)
 *   3. detail  – edge-aware unsharp mask + local-contrast "clarity"
 *   4. colour  – contrast curve, vibrance, warmth and a cinematic look (split-toning), with dithering
 *
 * It is classical image processing, not generative AI: it sharpens what is there and invents nothing.
 */

export type LookId = 'natural' | 'vivid' | 'golden' | 'neon' | 'film' | 'rain';

export interface EnhanceSettings {
  width: number; // output width; height = width / 2
  sharpen: number; // 0 – 1.5
  clarity: number; // 0 – 1
  vibrance: number; // -0.5 – 1
  warmth: number; // -1 – 1
  contrast: number; // 0 – 0.6
  look: LookId;
}

export const DEFAULT_SETTINGS: EnhanceSettings = {
  width: 4096,
  sharpen: 0.7,
  clarity: 0.35,
  vibrance: 0.3,
  warmth: 0,
  contrast: 0.18,
  look: 'natural',
};

export const LOOKS: Record<LookId, { label: string; shadow: [number, number, number]; highlight: [number, number, number]; amount: number; lift: number; sat: number }> = {
  natural: { label: 'Natural', shadow: [0.5, 0.5, 0.5], highlight: [0.5, 0.5, 0.5], amount: 0, lift: 0, sat: 1 },
  vivid: { label: 'Vivid 4K', shadow: [0.45, 0.5, 0.58], highlight: [0.56, 0.52, 0.46], amount: 0.12, lift: 0, sat: 1.12 },
  golden: { label: 'Golden Hour', shadow: [0.46, 0.44, 0.58], highlight: [0.7, 0.52, 0.32], amount: 0.32, lift: 0.01, sat: 1.05 },
  neon: { label: 'Neon Night', shadow: [0.25, 0.55, 0.7], highlight: [0.75, 0.35, 0.7], amount: 0.38, lift: 0.015, sat: 1.15 },
  film: { label: 'Film', shadow: [0.42, 0.52, 0.52], highlight: [0.6, 0.54, 0.44], amount: 0.2, lift: 0.05, sat: 0.88 },
  rain: { label: 'Rain-washed', shadow: [0.38, 0.48, 0.58], highlight: [0.48, 0.52, 0.56], amount: 0.26, lift: 0.03, sat: 0.8 },
};

export interface SourceInfo {
  width: number;
  height: number;
  aspect: number;
  kind: 'sphere' | 'wide' | 'partial';
}

export function describeSource(w: number, h: number): SourceInfo {
  const aspect = w / h;
  const kind = Math.abs(aspect - 2) < 0.06 ? 'sphere' : aspect > 2 ? 'wide' : 'partial';
  return { width: w, height: h, aspect, kind };
}

export async function loadImage(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}

type Src = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
const dims = (s: Src) => ({ w: 'naturalWidth' in s ? s.naturalWidth : s.width, h: 'naturalHeight' in s ? s.naturalHeight : s.height });

/**
 * Fit any panorama onto a 2:1 equirectangular canvas at (up to) its native resolution.
 * Wide/narrow panoramas are centred; the uncovered parts are filled with a soft, colour-matched blur
 * of the photo's own edges so the sphere has no black holes.
 */
export function fitToEquirect(src: Src, maxWidth = 8192): HTMLCanvasElement {
  const { w, h } = dims(src);
  const info = describeSource(w, h);
  let W = Math.min(maxWidth, info.kind === 'partial' ? Math.round(h * 2) : w);
  W = Math.max(512, W - (W % 2));
  const H = W / 2;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (info.kind === 'sphere') {
    ctx.drawImage(src, 0, 0, W, H);
    return c;
  }
  // soft background: the photo squeezed to a tiny canvas then stretched (a cheap, universal blur)
  const tiny = document.createElement('canvas');
  tiny.width = 24;
  tiny.height = 12;
  const t = tiny.getContext('2d')!;
  t.drawImage(src, 0, 0, 24, 12);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tiny, 0, 0, W, H);
  if (info.kind === 'wide') {
    const dh = W / info.aspect;
    const y = (H - dh) / 2;
    // feather edges into the fill
    ctx.drawImage(src, 0, y, W, dh);
    fadeEdge(ctx, tiny, 0, y - 1, W, Math.max(8, dh * 0.06), 'top');
    fadeEdge(ctx, tiny, 0, y + dh - Math.max(8, dh * 0.06) + 1, W, Math.max(8, dh * 0.06), 'bottom');
  } else {
    const dw = H * info.aspect;
    const x = (W - dw) / 2;
    ctx.drawImage(src, x, 0, dw, H);
    fadeEdge(ctx, tiny, x - 1, 0, Math.max(8, dw * 0.05), H, 'left');
    fadeEdge(ctx, tiny, x + dw - Math.max(8, dw * 0.05) + 1, 0, Math.max(8, dw * 0.05), H, 'right');
  }
  return c;
}

function fadeEdge(ctx: CanvasRenderingContext2D, tiny: HTMLCanvasElement, x: number, y: number, w: number, h: number, side: 'top' | 'bottom' | 'left' | 'right') {
  const { width: W, height: H } = ctx.canvas;
  const m = document.createElement('canvas');
  m.width = Math.ceil(w);
  m.height = Math.ceil(h);
  const mc = m.getContext('2d')!;
  mc.drawImage(tiny, -x * (m.width / w), -y * (m.height / h), W * (m.width / w), H * (m.height / h));
  mc.globalCompositeOperation = 'destination-in';
  const horiz = side === 'left' || side === 'right';
  const g = horiz ? mc.createLinearGradient(0, 0, m.width, 0) : mc.createLinearGradient(0, 0, 0, m.height);
  const fromSolid = side === 'top' || side === 'left';
  g.addColorStop(0, `rgba(0,0,0,${fromSolid ? 1 : 0})`);
  g.addColorStop(1, `rgba(0,0,0,${fromSolid ? 0 : 1})`);
  mc.fillStyle = g;
  mc.fillRect(0, 0, m.width, m.height);
  ctx.drawImage(m, x, y, w, h);
}

/* ------------------------------------------------------------------ */
/* WebGL2 pipeline                                                     */
/* ------------------------------------------------------------------ */

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

const LANCZOS = `#version 300 es
precision highp float;
uniform sampler2D src; uniform vec2 srcSize; uniform vec2 dir; uniform float ratio; // dst/src along dir
in vec2 uv; out vec4 o;
float sinc(float x){ x*=3.14159265; return abs(x)<1e-4?1.:sin(x)/x; }
void main(){
  float scale = max(1., 1./ratio);            // widen the kernel when downscaling
  float support = 3.*scale;
  vec2 px = uv*srcSize - 0.5;                 // source pixel coordinate (centres at integers)
  float c = dot(px, dir);
  float f = floor(c);
  vec4 acc = vec4(0.); float wsum = 0.;
  for (int i = -24; i <= 24; i++) {
    float s = f + float(i);
    float d = (s - c) / scale;
    if (abs(d) >= 3.) continue;
    float w = sinc(d)*sinc(d/3.);
    vec2 q = px + dir*(s - c);
    acc += texture(src, (q+0.5)/srcSize) * w; wsum += w;
  }
  o = clamp(acc/wsum, 0., 1.);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D src; uniform vec2 texel; uniform vec2 dir; uniform float sigma;
in vec2 uv; out vec4 o;
void main(){
  vec4 acc = vec4(0.); float ws = 0.;
  for (int i=-12;i<=12;i++){ float x=float(i); float w=exp(-x*x/(2.*sigma*sigma)); acc+=texture(src, uv+dir*texel*x*max(1.,sigma/4.))*w; ws+=w; }
  o = acc/ws;
}`;

const FINAL = `#version 300 es
precision highp float;
uniform sampler2D up, blurS, blurL; uniform vec2 size;
uniform float sharpen, clarity, vibrance, warmth, contrast, lookAmt, lift, sat;
uniform vec3 shadowTint, highTint;
in vec2 uv; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 c = texture(up, uv).rgb;
  vec3 b1 = texture(blurS, uv).rgb;
  vec3 b2 = texture(blurL, uv).rgb;
  // edge-aware unsharp mask: skip near-flat areas so noise isn't amplified
  vec3 d1 = c - b1;
  c += sharpen * d1 * smoothstep(0.003, 0.025, abs(lum(d1)));
  // clarity: local contrast, strongest in the midtones
  float l = lum(c);
  float mid = 1. - pow(abs(2.*l - 1.), 2.);
  c += clarity * (l - lum(b2)) * mid * 1.4;
  c = clamp(c, 0., 1.);
  // contrast curve
  c = mix(c, c*c*(3.-2.*c), contrast);
  // vibrance (boosts muted colours more than saturated ones) + look saturation
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float l2 = lum(c);
  c = mix(vec3(l2), c, (1. + vibrance*(1. - (mx-mn))) * sat);
  // warmth
  c += vec3(0.06, 0.012, -0.06) * warmth;
  // split-tone look
  float l3 = clamp(lum(c), 0., 1.);
  vec3 tone = mix(shadowTint, highTint, smoothstep(0.15, 0.85, l3));
  c = mix(c, clamp(c + (tone - 0.5)*0.6, 0., 1.), lookAmt);
  c = lift + c*(1. - lift);
  // triangular dither kills banding in skies
  float n = hash(uv*size) + hash(uv*size + 17.3) - 1.;
  o = vec4(clamp(c + n/255., 0., 1.), 1.);
}`;

interface Target {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export function maxOutputWidth(): number {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 0;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const mobile = matchMedia('(pointer: coarse)').matches;
    return Math.min(max, mobile ? 4096 : 8192);
  } catch {
    return 0;
  }
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Run the full pipeline. Returns a canvas holding the enhanced equirect image. */
export async function enhance(
  fitted: HTMLCanvasElement,
  s: EnhanceSettings,
  onProgress: (p: number, label: string) => void = () => {},
): Promise<HTMLCanvasElement> {
  const out = document.createElement('canvas');
  const W = s.width;
  const H = W / 2;
  out.width = W;
  out.height = H;
  const gl = out.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
  if (!gl) throw new Error('WebGL2 is not available in this browser');
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  if (W > max) throw new Error(`This device supports images up to ${max}px wide`);

  const compile = (fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader error');
      gl.attachShader(p, sh);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link error');
    return p;
  };
  const lanczos = compile(LANCZOS);
  const blur = compile(BLUR);
  const final = compile(FINAL);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const makeTex = (w: number, h: number, data: TexImageSource | null) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (data) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); // 360° seam wraps
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const target = (w: number, h: number): Target => {
    const tex = makeTex(w, h, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  };
  const draw = (prog: WebGLProgram, dst: Target | null, uniforms: (u: (n: string) => WebGLUniformLocation | null) => void, textures: WebGLTexture[]) => {
    gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H);
    textures.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    uniforms((n) => gl.getUniformLocation(prog, n));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const step = async (p: number, label: string) => {
    gl.finish();
    onProgress(p, label);
    await frame();
  };

  const sw = fitted.width;
  const sh = fitted.height;
  await step(0.05, 'Uploading panorama to the GPU');
  const src = makeTex(sw, sh, fitted);

  // Lanczos: horizontal then vertical
  const a = target(W, sh);
  draw(lanczos, a, (u) => {
    gl.uniform1i(u('src'), 0);
    gl.uniform2f(u('srcSize'), sw, sh);
    gl.uniform2f(u('dir'), 1, 0);
    gl.uniform1f(u('ratio'), W / sw);
  }, [src]);
  await step(0.3, `Lanczos upscale ${sw}→${W}px wide`);
  const up = target(W, H);
  draw(lanczos, up, (u) => {
    gl.uniform1i(u('src'), 0);
    gl.uniform2f(u('srcSize'), W, sh);
    gl.uniform2f(u('dir'), 0, 1);
    gl.uniform1f(u('ratio'), H / sh);
  }, [a.tex]);
  gl.deleteTexture(src);
  gl.deleteTexture(a.tex);
  await step(0.5, `Resampled to ${W}×${H}`);

  // detail layers
  const blurPass = (from: WebGLTexture, fw: number, fh: number, dst: Target, dir: [number, number], sigma: number) =>
    draw(blur, dst, (u) => {
      gl.uniform1i(u('src'), 0);
      gl.uniform2f(u('texel'), 1 / fw, 1 / fh);
      gl.uniform2f(u('dir'), ...dir);
      gl.uniform1f(u('sigma'), sigma);
    }, [from]);
  const sigS = 0.8 + (W / 4096) * 0.6;
  const t1 = target(W, H);
  const bS = target(W, H);
  blurPass(up.tex, W, H, t1, [1, 0], sigS);
  blurPass(t1.tex, W, H, bS, [0, 1], sigS);
  gl.deleteTexture(t1.tex);
  await step(0.68, 'Building sharpening mask');
  const qw = W / 4;
  const qh = H / 4;
  const q1 = target(qw, qh);
  const bL = target(qw, qh);
  blurPass(up.tex, W, H, q1, [1, 0], 6);
  blurPass(q1.tex, qw, qh, bL, [0, 1], 6);
  gl.deleteTexture(q1.tex);
  await step(0.82, 'Measuring local contrast');

  const L = LOOKS[s.look];
  draw(final, null, (u) => {
    gl.uniform1i(u('up'), 0);
    gl.uniform1i(u('blurS'), 1);
    gl.uniform1i(u('blurL'), 2);
    gl.uniform2f(u('size'), W, H);
    gl.uniform1f(u('sharpen'), s.sharpen * 1.6);
    gl.uniform1f(u('clarity'), s.clarity);
    gl.uniform1f(u('vibrance'), s.vibrance);
    gl.uniform1f(u('warmth'), s.warmth);
    gl.uniform1f(u('contrast'), s.contrast);
    gl.uniform1f(u('lookAmt'), L.amount);
    gl.uniform1f(u('lift'), L.lift);
    gl.uniform1f(u('sat'), L.sat);
    gl.uniform3f(u('shadowTint'), ...L.shadow);
    gl.uniform3f(u('highTint'), ...L.highlight);
  }, [up.tex, bS.tex, bL.tex]);
  await step(1, 'Colour grade applied');
  // output canvas is bottom-up already flipped on upload, so it reads the right way round
  [up.tex, bS.tex, bL.tex].forEach((t) => gl.deleteTexture(t));
  return out;
}

export function canvasToBlob(c: HTMLCanvasElement, type = 'image/jpeg', q = 0.92): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode image'))), type, q));
}

export function thumbnail(c: HTMLCanvasElement | ImageBitmap | HTMLImageElement, w = 640): HTMLCanvasElement {
  const { w: sw, h: sh } = dims(c as Src);
  const t = document.createElement('canvas');
  t.width = w;
  t.height = Math.round((w * sh) / sw);
  const ctx = t.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, 0, 0, t.width, t.height);
  return t;
}
