import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  RigidBody,
  CuboidCollider,
  useBeforePhysicsStep,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { riverLevel, riverX, random } from '../config/expedition';
import { sunAt } from './SkyCycle';
import { RiverSimulation } from './riverSimulation';
import { useGame } from '../store';

const vertex = `
uniform mat4 textureMatrix;
varying vec4 mirrorUV; varying vec3 point; varying vec2 channel; varying float disturbance;
void main(){
  vec4 p=vec4(position,1.);point=(modelMatrix*p).xyz;mirrorUV=textureMatrix*p;
  channel=uv;disturbance=position.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const fragment = `
uniform float t,live,sunlightLevel;uniform vec3 toSun; uniform sampler2D tDiffuse,basin,waveMap; uniform vec3 mistTint;uniform float reach;
varying vec4 mirrorUV; varying vec3 point; varying vec2 channel; varying float disturbance;
void main(){
  vec2 q=point.xz;
  vec3 wave=texture2D(waveMap,q*vec2(.123,.197)+vec2(t*.009,t*.056)).rgb;
  vec3 swell=texture2D(waveMap,q.yx*vec2(.117,.094)+vec2(t*.035,-t*.017)).rgb;
  float r=.85*wave.b+.27*swell.b;
  vec2 slope=(wave.rg-.5)*.37+(swell.gr-.5)*.16;
  vec3 micro=vec3(slope.x,1.,slope.y);
  vec3 geom=normalize(cross(dFdx(point),dFdy(point)));if(geom.y<0.)geom=-geom;
  vec3 n=normalize(geom+vec3(micro.x,0.,micro.z)); vec3 eye=normalize(cameraPosition-point),rd=reflect(-eye,n);
  float fres=.025+.88*pow(1.-clamp(dot(eye,n),0.,1.),4.);
  vec2 envUV=vec2(atan(rd.z,rd.x)/6.283185+.5,clamp(.49+rd.y*1.5,.015,.99));
  vec3 refl=texture2D(basin,envUV).rgb*sunlightLevel;
  if(live>.5)refl=texture2D(tDiffuse,clamp(mirrorUV.xy/mirrorUV.w+n.xz*.03,.002,.998)).rgb;
  float depth=1.-pow(abs(channel.x*2.-1.),2.);
  float sunlight=pow(max(0.,dot(reflect(-normalize(toSun),n),eye)),78.);
  float caustic=pow(1.-abs(sin(q.x*7.+r*8.)*cos(q.y*5.-t*.7+r*3.)),14.);
  vec3 liquid=mix(vec3(.12,.32,.22),vec3(.012,.148,.132),depth)+caustic*.054*(1.-depth);
  float foam=smoothstep(.045,.12,abs(disturbance))*.54+smoothstep(.93,1.,abs(channel.x*2.-1.))*r*.24;
  vec3 c=mix(liquid*sunlightLevel,refl,clamp(.16+fres,0.,.95))+sunlight*sunlightLevel*vec3(1.8,1.54,1.1);
  gl_FragColor=vec4(mix(c,vec3(.69,.83,.76)*sunlightLevel,clamp(foam,0.,.6)),clamp(.25+depth*.42+fres*.5,.22,.96));
  float fog=smoothstep(4.,reach,length(cameraPosition-point));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mistTint,fog);
  gl_FragColor.a*=1.-smoothstep(reach*.7,reach,length(cameraPosition-point));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Pre-filter water slopes so the broad river costs two texture samples
// per pixel. Local wakes still deform the surface in the physics mesh.
function waveTexture() {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    rng = random(628);
  const h = new Float32Array(size * size);
  for (const n of [12, 24, 48, 96]) {
    const samples = Float32Array.from({ length: n * n }, rng);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = Math.floor((x * n) / size),
          j = Math.floor((y * n) / size);
        const u = T.MathUtils.smoothstep((x * n) / size - i, 0, 1),
          v = T.MathUtils.smoothstep((y * n) / size - j, 0, 1);
        const row = (k: number) => samples[k * n + i] * (1 - u) + samples[k * n + ((i + 1) % n)] * u;
        h[y * size + x] += ((row(j) * (1 - v) + row((j + 1) % n) * v) * 6.4) / n;
      }
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        at = (a: number, b: number) => h[((b + size) % size) * size + ((a + size) % size)];
      const encode = (s: number) => T.MathUtils.clamp(128 + s * 990, 0, 255);
      data.set(
        [encode(at(x - 1, y) - at(x + 1, y)), encode(at(x, y - 1) - at(x, y + 1)), 255 * h[i], 255],
        4 * i,
      );
    }
  const texture = new T.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
function Driftwood({ river, bark }: { river: RiverSimulation; bark: T.Texture }) {
  const body = useRef<RapierRigidBody>(null),
    session = useGame((s) => s.session);
  const { point, q } = useMemo(() => ({ point: new T.Vector3(), q: new T.Quaternion() }), []);
  useEffect(() => {
    if (body.current) {
      body.current.setTranslation({ x: riverX(12), y: riverLevel + 0.15, z: 12 }, true);
      body.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }, [session]);
  useBeforePhysicsStep(() => {
    const b = body.current;
    if (!b || useGame.getState().screen !== 'play') return;
    const p = b.translation(),
      rot = b.rotation();
    q.set(rot.x, rot.y, rot.z, rot.w);
    for (const offset of [-0.63, 0.63]) {
      point.set(offset, 0, 0).applyQuaternion(q);
      point.x += p.x;
      point.y += p.y;
      point.z += p.z;
      const submerged = T.MathUtils.clamp(
        (river.surface(point.x, point.z) - point.y + 0.15) / 0.3,
        0,
        1,
      );
      if (!submerged) continue;
      const velocity = b.velocityAtPoint(point),
        mass = b.mass() / 2,
        dt = 1 / 60;
      b.applyImpulseAtPoint(
        {
          x: -velocity.x * 2 * submerged * mass * dt,
          y: (33 - velocity.y * 6) * submerged * mass * dt,
          z: (-0.5 - velocity.z) * 2 * submerged * mass * dt,
        },
        point,
        true,
      );
      if (Math.abs(velocity.y) > 0.07) river.disturb(point.x, point.z, -velocity.y * 0.035);
    }
  });
  return (
    <RigidBody
      ref={body}
      position={[riverX(12), riverLevel + 0.15, 12]}
      colliders={false}
      angularDamping={0.7}
    >
      <CuboidCollider args={[0.91, 0.11, 0.14]} density={0.7} />
      <mesh name="Floating driftwood" rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.12, 0.17, 1.85, 10]} />
        <meshStandardMaterial map={bark} color="#a99478" roughness={0.48} />
      </mesh>
    </RigidBody>
  );
}

function Falls() {
  const sheet = useRef<T.ShaderMaterial>(null),
    spray = useRef<T.Points>(null);
  const seeds = useMemo(() => {
    const r = random(112);
    return Array.from({ length: 88 }, () => [r(), r(), r(), r()]);
  }, []);
  const drops = useMemo(() => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(seeds.length * 3), 3));
    return g;
  }, [seeds]);
  useEffect(() => () => drops.dispose(), [drops]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (sheet.current) {
      sheet.current.uniforms.time.value = t;
      sheet.current.uniforms.sunlightLevel.value =
        0.21 + 0.79 * sunAt(useGame.getState().daylight).light;
    }
    const p = drops.attributes.position;
    seeds.forEach(([a, b, c, d], i) => {
      const age = (t * 0.85 + a) % 1,
        angle = b * 6.283;
      p.setXYZ(
        i,
        (c - 0.5) * 3 + Math.sin(angle) * age * 1.7,
        age * 3.9 - age * age * 4.2,
        Math.cos(angle) * age * 1.4 + d * 0.6,
      );
    });
    p.needsUpdate = true;
  });
  return (
    <group position={[riverX(42), riverLevel, 42]}>
      <mesh position={[0, 3.4, 0.12]}>
        <planeGeometry args={[3.6, 6.85, 22, 28]} />
        <shaderMaterial
          ref={sheet}
          side={T.DoubleSide}
          transparent
          depthWrite={false}
          uniforms={{ time: { value: 0 }, sunlightLevel: { value: 1 } }}
          vertexShader={`varying vec2 v;uniform float time; void main(){v=uv;vec3 p=position;p.z+=pow(uv.y,5.)*.85+sin(uv.x*44.+time)*.035;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`}
          fragmentShader={`varying vec2 v;uniform float time,sunlightLevel;void main(){float streak=sin(v.x*103.+sin(v.y*8.+time*3.))*sin(v.x*29.+v.y*4.-time*2.);float veil=.35+.35*streak+.18*sin(v.y*80.+time*20.+v.x*69.);float edge=smoothstep(0.,.09,min(v.x,1.-v.x));gl_FragColor=vec4(sunlightLevel*mix(vec3(.52,.73,.69),vec3(.93,.97,.91),veil),edge*(.33+veil*.47));}`}
        />
      </mesh>
      <points ref={spray} geometry={drops} frustumCulled={false}>
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={`void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(54./max(1.,-p.z),1.,18.);gl_Position=projectionMatrix*p;}`}
          fragmentShader={`void main(){float a=max(0.,1.-2.*length(gl_PointCoord-.5));gl_FragColor=vec4(.84,.96,.93,a*a*.46);}`}
        />
      </points>
    </group>
  );
}
export function River({
  simulation,
  basin,
  bark,
}: {
  simulation: RiverSimulation;
  basin: T.Texture;
  bark: T.Texture;
}) {
  const quality = useGame((s) => s.prefs.quality),
    { gl } = useThree();
  const water = useMemo(() => {
    const col = simulation.columns,
      row = simulation.rows,
      g = new T.PlaneGeometry(1, 1, col - 1, row - 1);
    const p = g.attributes.position;
    for (let j = 0; j < row; j++)
      for (let i = 0; i < col; i++) p.setXYZ(j * col + i, simulation.x(i, j), -simulation.z(j), 0);
    g.computeBoundingSphere();
    const shader = {
      name: 'Rainforest river',
      uniforms: {
        color: { value: new T.Color() },
        waveMap: { value: null },
        mistTint: { value: new T.Color() },
        reach: { value: 60 },
        textureMatrix: { value: new T.Matrix4() },
        tDiffuse: { value: null },
        basin: { value: null },
        live: { value: 0 },
        sunlightLevel: { value: 1 },
        toSun: { value: new T.Vector3() },
        t: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    };
    const size = quality === 'Ultra' ? 512 : 256;
    const mirror = new Reflector(g, {
      shader,
      textureWidth: size,
      textureHeight: size,
      multisample: 0,
      clipBias: 0.003,
    });
    mirror.name = 'Mistfall river';
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = riverLevel;
    mirror.renderOrder = 2;
    const mat = mirror.material as T.ShaderMaterial;
    mat.transparent = true;
    mat.forceSinglePass = true;
    mat.uniforms.waveMap.value = waveTexture();
    mat.uniforms.reach.value = quality === 'Low' ? 51 : quality === 'Medium' ? 62 : 74;
    mirror.frustumCulled = false;
    (p as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
    mat.depthWrite = false;
    mat.side = T.DoubleSide;
    mat.uniforms.basin.value = basin;
    const draw = mirror.onBeforeRender.bind(mirror);
    let frame = 0;
    const frustum = new T.Frustum(),
      matrix = new T.Matrix4(),
      box = new T.Box3();
    function riverInView(cam: T.Camera) {
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      );
      for (let z = cam.position.z - 80; z < cam.position.z + 80; z += 10) {
        const x = riverX(z + 5);
        box.min.set(x - 6.5, riverLevel - 0.6, z);
        box.max.set(x + 6.5, riverLevel + 0.6, z + 10);
        if (frustum.intersectsBox(box)) return true;
      }
      return false;
    }
    mirror.onBeforeRender = (...args) => {
      if (args[1].overrideMaterial) return;
      const cam = args[2],
        available =
          quality !== 'Low' &&
          gl.extensions.has('EXT_color_buffer_float') &&
          cam.position.y > riverLevel &&
          Math.abs(cam.position.x - riverX(cam.position.z)) < 30 &&
          riverInView(cam);
      mat.uniforms.live.value = available ? 1 : 0;
      if (!available) frame = 0;
      if (available && frame++ % (quality === 'Ultra' ? 1 : 3) === 0) draw(...args);
    };
    return mirror;
  }, [simulation, quality, basin, gl]);
  useEffect(
    () => () => {
      (water.material as T.ShaderMaterial).uniforms.waveMap.value.dispose();
      water.geometry.dispose();
      water.dispose();
    },
    [water],
  );
  useBeforePhysicsStep(() => {
    if (useGame.getState().screen === 'play') simulation.advance(1 / 60);
  });
  useFrame(({ clock, scene, camera }) => {
    const values = (water.material as T.ShaderMaterial).uniforms,
      { light, angle, height } = sunAt(useGame.getState().daylight);
    values.t.value = clock.elapsedTime;
    values.mistTint.value.copy(scene.fog!.color);
    const reach = values.reach.value + 4,
      z = camera.position.z,
      offset = simulation.length / 2;
    const first = Math.max(0, Math.floor((z + offset - reach) / simulation.dz));
    const last = Math.min(simulation.rows - 1, Math.ceil((z + offset + reach) / simulation.dz));
    const stride = (simulation.columns - 1) * 6;
    water.geometry.setDrawRange(first * stride, (last - first) * stride);
    values.sunlightLevel.value = 0.095 + 0.905 * light;
    values.toSun.value.set(Math.cos(angle), height, -0.46);
    if (water.userData.revision === simulation.revision) return;
    const p = water.geometry.attributes.position;
    const start = first * simulation.columns,
      end = (last + 1) * simulation.columns;
    const pos = p as T.BufferAttribute;
    for (let i = start; i < end; i++) pos.array[3 * i + 2] = simulation.height[i];
    pos.clearUpdateRanges();
    pos.addUpdateRange(3 * start, 3 * (end - start));
    p.needsUpdate = true;
    water.userData.revision = simulation.revision;
  });
  return (
    <>
      <primitive object={water} />
      <Falls />
      <Driftwood river={simulation} bark={bark} />
    </>
  );
}
