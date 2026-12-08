import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING } from './lighting';
import { useWorld } from '../state/store';

/**
 * Registers `capture360(width)`: renders the live world around the camera into a cube map and
 * unwraps it into a standard equirectangular photo sphere (image centre = where you're facing,
 * horizon level). Used by "Snap 360" so your virtual walks become 360° photos too.
 */
export const captureApi: { capture: ((width: number) => Promise<HTMLCanvasElement>) | null } = { capture: null };

const UNWRAP_FS = `
uniform samplerCube cube; uniform float yaw; uniform float exposure;
varying vec2 vUv;
vec3 aces(vec3 x){ x*=exposure; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-0.055, step(0.0031308, c)); }
void main(){
  float lon = (vUv.x - 0.5) * 6.2831853;
  float lat = (vUv.y - 0.5) * 3.1415927;
  vec3 d = vec3(cos(lat)*sin(lon), sin(lat), -cos(lat)*cos(lon));
  float c = cos(yaw), s = sin(yaw);
  d = vec3(c*d.x + s*d.z, d.y, -s*d.x + c*d.z);
  vec3 col = textureCube(cube, d).rgb;
  gl_FragColor = vec4(toSRGB(aces(col)), 1.);
}`;

export function Capture360() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    captureApi.capture = async (width) => {
      const W = Math.min(width, gl.capabilities.maxTextureSize);
      const H = W / 2;
      const face = Math.min(2048, gl.capabilities.maxCubemapSize);
      const cubeRT = new THREE.WebGLCubeRenderTarget(face, { type: THREE.HalfFloatType, generateMipmaps: false });
      const cubeCam = new THREE.CubeCamera(0.3, 60000, cubeRT);
      cubeCam.position.copy(camera.position);
      scene.add(cubeCam);
      cubeCam.update(gl, scene);
      scene.remove(cubeCam);

      const yaw = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y;
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          cube: { value: cubeRT.texture },
          yaw: { value: yaw },
          exposure: { value: LIGHTING[useWorld.getState().lighting].exposure },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: UNWRAP_FS,
        depthTest: false,
        depthWrite: false,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      const qScene = new THREE.Scene();
      qScene.add(quad);
      const out = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: false });
      const prev = gl.getRenderTarget();
      const prevTone = gl.toneMapping;
      gl.toneMapping = THREE.NoToneMapping;
      gl.setRenderTarget(out);
      gl.render(qScene, new THREE.Camera());
      const px = new Uint8Array(W * H * 4);
      gl.readRenderTargetPixels(out, 0, 0, W, H, px);
      gl.setRenderTarget(prev);
      gl.toneMapping = prevTone;
      [cubeRT, out, mat, quad.geometry].forEach((o) => o.dispose());

      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d')!;
      const img = ctx.createImageData(W, H);
      const row = W * 4;
      for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
      ctx.putImageData(img, 0, 0);
      return c;
    };
    return () => {
      captureApi.capture = null;
    };
  }, [gl, scene, camera]);
  return null;
}
