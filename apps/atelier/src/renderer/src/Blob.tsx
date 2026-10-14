import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * The setup interview's blob (Theo, 2026-10-15): a sphere that 3D noise keeps moving, its energy set
 * by what Jarvis does — calm while it listens, stirred while it works — and its tint by the moment.
 * It eases from one to the other, never jumps. Drawn only while its screen is open and visible.
 */

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

const VERTEX = /* glsl */ `
uniform float uTime; uniform float uEnergy;
varying vec3 vNormal; varying vec3 vView; varying float vLift;
${NOISE}
void main(){
  float n = snoise(normal * (1.1 + uEnergy * 0.7) + vec3(uTime * (0.16 + uEnergy * 0.55)));
  float n2 = snoise(normal * 3.0 - vec3(uTime * 0.3));
  float lift = n * (0.09 + uEnergy * 0.16) + n2 * 0.015;
  vec3 p = position + normal * lift;
  vLift = lift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = normalize(-mv.xyz);
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`

const FRAGMENT = /* glsl */ `
uniform vec3 uTint;
varying vec3 vNormal; varying vec3 vView; varying float vLift;
void main(){
  float rim = pow(1.0 - max(dot(normalize(vNormal), vView), 0.0), 2.4);
  float light = max(dot(normalize(vNormal), normalize(vec3(-0.45, 0.65, 0.6))), 0.0);
  vec3 base = vec3(0.03) + uTint * (0.06 + light * 0.32 + vLift * 0.6);
  vec3 col = base + uTint * rim * 0.9 + vec3(rim * 0.12);
  gl_FragColor = vec4(col, 1.0);
}`

export default function Blob({ energy, tint }: { energy: number; tint: string }): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const target = useRef({ energy, tint: new THREE.Color(tint) })
  target.current = { energy, tint: new THREE.Color(tint) }
  useEffect(() => {
    const el = host.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20)
    camera.position.z = 4.4
    const uniforms = { uTime: { value: 0 }, uEnergy: { value: target.current.energy }, uTint: { value: target.current.tint.clone() } }
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 96), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }))
    scene.add(mesh)
    const resize = (): void => {
      const { width, height } = el.getBoundingClientRect()
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    let raf = 0
    const t0 = performance.now()
    const frame = (): void => {
      // A hidden window draws nothing.
      if (document.hidden) {
        raf = requestAnimationFrame(frame)
        return
      }
      const t = (performance.now() - t0) / 1000
      uniforms.uTime.value = t
      // It eases toward what Jarvis does, never jumps.
      uniforms.uEnergy.value += (target.current.energy - uniforms.uEnergy.value) * 0.04
      uniforms.uTint.value.lerp(target.current.tint, 0.04)
      const breath = 1 + Math.sin(t * 1.3) * 0.015
      mesh.scale.setScalar(breath)
      mesh.rotation.y = t * 0.08
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }
    frame()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      renderer.forceContextLoss()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [])
  return <div ref={host} className="size-full [&>canvas]:size-full" />
}
