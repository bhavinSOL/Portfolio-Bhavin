import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as T from 'three';
import { useGame } from '../store';
export const dayLength = 900,
  nightLength = 360,
  cycleLength = dayLength + nightLength;
export function sunAt(seconds: number) {
  const t = ((seconds % cycleLength) + cycleLength) % cycleLength;
  const angle =
    t < dayLength ? (Math.PI * t) / dayLength : Math.PI + (Math.PI * (t - dayLength)) / nightLength;
  const height = Math.sin(angle);
  return {
    angle,
    height,
    light: T.MathUtils.smoothstep(height, -0.31, 0.19),
    warm: Math.exp(-height * height * 22),
  };
}
const skyVertex = `
varying vec3 direction;
void main(){
 direction=position;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=p.xyww;
}`;
const skyRadiance = `
uniform vec3 haze;uniform sampler2D panorama;uniform float solarLight,warm;uniform vec3 towardSun;
vec3 basinRadiance(vec3 ray){
 float bearing=atan(ray.x,ray.z)/6.283185+.5;
 vec2 uv=vec2(1.-abs(fract(bearing*2.)*2.-1.),clamp(.495+ray.y*.93,.01,.99));
 vec3 mountains=texture2D(panorama,uv).rgb;
 vec3 sky=mix(mountains,vec3(.155,.368,.57),smoothstep(.31,.74,ray.y));
 float sun=max(0.,dot(ray,towardSun)),moon=max(0.,dot(ray,-towardSun));
 float star=step(.9986,fract(sin(dot(floor(ray*480.),vec3(14.13,54.45,74.51)))*13845.3));
 vec3 night=mountains*.053*vec3(.42,.66,1.)+vec3(.004,.012,.033)+vec3(.57,.72,.91)*(pow(moon,340.)*.28+smoothstep(.99968,.9998,moon)+star*smoothstep(.14,.4,ray.y));
 vec3 color=mix(night,sky,solarLight)+vec3(1.,.39,.115)*warm*exp(-abs(ray.y)*4.)*(.05+.46*sun);
 color+=vec3(1.,.88,.59)*solarLight*(.34*pow(sun,26.)+pow(sun,400.)+4.*smoothstep(.99967,.99982,sun));
 color=mix(haze,color,smoothstep(-.015,.16,ray.y));
 return color;
}`;
const skyFragment = `
${skyRadiance}
varying vec3 direction;
void main(){
 gl_FragColor=vec4(basinRadiance(normalize(direction)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// Integrate a low, wind-driven mist volume along the view ray up to the opaque
// surface. Every step uses world coordinates so the banks stay fixed as we turn.
const vertexMist = `
#ifdef USE_FOG
 vec3 lineOfSight = mistPoint - cameraPosition;
 float rayLen = min(length(lineOfSight),115.);
 float density = 0.;
 for(int i=0;i<5;i++){
   vec3 p=cameraPosition+lineOfSight*((float(i)+.5)*.2);
   float layer=exp(-max(0.,p.y+1.5)*.21);
   float wisps=.58+.24*sin(dot(p.xz,vec2(.18,.063))+mistTime*.047)+.18*sin(.21*p.z-.3*p.y+mistTime*.065);
   density+=layer*wisps;
 }
 mistOpacity=1.-exp(-rayLen*(.002+density*.0038)-.000115*rayLen*rayLen);
#endif
`;
const mist = `
#ifdef USE_FOG
 vec3 lineOfSight=mistPoint-cameraPosition;
 float rayLen=length(lineOfSight);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,mistOpacity);
 if(rayLen>mistLimit*.54)gl_FragColor.rgb=mix(gl_FragColor.rgb,basinRadiance(normalize(lineOfSight)),smoothstep(mistLimit*.54,mistLimit,rayLen));
#endif
`;
// The foliage cards have no specular or normal map. On hardware without
// shadows, interpolate their two-sided diffuse light across each leaf.
const leafLight = `
#ifndef USE_SHADOWMAP
#include <lights_pars_begin>
varying vec3 litFront;
varying vec3 litBack;
vec3 leafIrradiance(vec3 n,vec3 pos){
 vec3 e=ambientLightColor;
 #if NUM_HEMI_LIGHTS > 0
  e+=getHemisphereLightIrradiance(hemisphereLights[0],n);
 #endif
 #if NUM_DIR_LIGHTS > 0
  for(int i=0;i<NUM_DIR_LIGHTS;i++){
    float ndl=dot(n,directionalLights[i].direction);
    e+=directionalLights[i].color*(max(ndl,0.)+max(-ndl,0.)*.105);
  }
 #endif
 #if NUM_POINT_LIGHTS > 0
  IncidentLight lamp;
  getPointLightInfo(pointLights[0],pos,lamp);
  e+=lamp.color*max(dot(n,lamp.direction),0.);
 #endif
 return e*RECIPROCAL_PI;
}
#endif
`;
const applyLeafLight = `
#ifndef USE_SHADOWMAP
 litFront=leafIrradiance(normalize(transformedNormal),mvPosition.xyz);
 litBack=leafIrradiance(-normalize(transformedNormal),mvPosition.xyz);
#endif
`;
export function SkyCycle({ basin }: { basin: T.Texture }) {
  const { scene } = useThree(),
    session = useGame((s) => s.session),
    quality = useGame((s) => s.prefs.quality);
  const sun = useRef<T.DirectionalLight>(null),
    moon = useRef<T.DirectionalLight>(null),
    ambient = useRef<T.HemisphereLight>(null),
    lamp = useRef<T.PointLight>(null);
  const time = useRef(0);
  const params = useMemo(
    () => ({
      haze: { value: new T.Color() },
      foot: { value: new T.Vector3() },
      panorama: { value: basin },
      solarLight: { value: 1 },
      warm: { value: 0 },
      towardSun: { value: new T.Vector3() },
      mistTime: { value: 0 },
      mistLimit: { value: 74 },
    }),
    [basin],
  );
  // Share one set of live uniform references with the atmospheric shaders.
  const skyMaterial = useMemo(
    () =>
      new T.ShaderMaterial({
        uniforms: params,
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        depthWrite: false,
        fog: false,
        side: T.BackSide,
      }),
    [params],
  );
  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);
  const colors = useMemo(
    () =>
      ['#b6d1c7', '#263653', '#efaa72', '#fff0ce', '#f18951', '#e1f6ed', '#7394c9'].map(
        (c) => new T.Color(c),
      ),
    [],
  );
  useEffect(() => {
    time.current = 0;
  }, [session]);
  useLayoutEffect(() => {
    const materials = new Set<T.Material>();
    const explorer = scene.getObjectByName('Expedition leader');
    if (explorer) params.foot.value = explorer.position;
    const floor = scene.getObjectByName('Forest floor') as T.Mesh;
    scene.traverse((obj) => {
      if (
        obj instanceof T.Mesh &&
        (obj.material instanceof T.MeshStandardMaterial ||
          obj.material instanceof T.MeshLambertMaterial)
      )
        materials.add(obj.material);
    });
    for (const m of materials) {
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, params);
        shader.uniforms.foot = params.foot;
        // Integrate the mist column at vertices, then interpolate the optical
        // depth. This avoids rerunning the volume loop for every covered pixel.
        shader.vertexShader =
          'varying vec3 mistPoint; varying float mistOpacity; uniform float mistTime;\n' +
          shader.vertexShader.replace(
            '#include <fog_vertex>',
            '#include <fog_vertex>\nmistPoint=cameraPosition+mvPosition.xyz*mat3(viewMatrix);\n' +
              vertexMist,
          );
        if (m instanceof T.MeshLambertMaterial && m.alphaTest > 0) {
          shader.vertexShader = shader.vertexShader
            .replace('void main() {', leafLight + '\nvoid main() {')
            .replace('#include <fog_vertex>', '#include <fog_vertex>\n' + applyLeafLight);
          shader.fragmentShader =
            '#ifndef USE_SHADOWMAP\nvarying vec3 litFront;varying vec3 litBack;\n#endif\n' +
            shader.fragmentShader
              .replace(
                '#include <lights_lambert_fragment>',
                '#ifdef USE_SHADOWMAP\n#include <lights_lambert_fragment>',
              )
              .replace(
                '#include <lights_fragment_end>',
                '#include <lights_fragment_end>\n#else\nreflectedLight.directDiffuse=diffuseColor.rgb*(gl_FrontFacing?litFront:litBack);\n#endif',
              );
        }
        if (m.name === 'Trail canvas') {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n float weave=dot(diffuseColor.rgb,vec3(.29,.57,.14)); diffuseColor.rgb=mix(vec3(.43,.38,.22),vec3(.86,.32,.09),smoothstep(.04,.4,diffuseColor.r-diffuseColor.b))*weave;',
          );
        }
        if (m === floor?.material) {
          const [map, normal, rough] = m.userData.litter;
          Object.assign(shader.uniforms, {
            leafLayer: { value: map },
            leafNormal: { value: normal },
            leafRough: { value: rough },
          });
          // Use shared terrain color weights for path edges and irregular leaf litter.
          shader.fragmentShader =
            'uniform sampler2D leafLayer,leafNormal,leafRough;\n' +
            shader.fragmentShader
              .replace(
                '#include <map_fragment>',
                '#include <map_fragment>\n float leaves=smoothstep(.1,.44,1.-vColor.r+.105*sin(mistPoint.x*1.4+sin(mistPoint.z*2.1))); vec2 layerUV=vMapUv*.81;diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(leafLayer,layerUV).rgb,leaves);',
              )
              .replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,texture2D(leafRough,layerUV).g,leaves);',
              )
              .replace(
                '#include <normal_fragment_maps>',
                T.ShaderChunk.normal_fragment_maps.replace(
                  /texture2D\(\s*normalMap,\s*vNormalMapUv\s*\)\.xyz/g,
                  'mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(leafNormal,layerUV).xyz,leaves)',
                ),
              );
        }
        if (m === floor?.material)
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            'vec3 offsetFoot=mistPoint-foot; outgoingLight*=1.-.64*exp(-dot(offsetFoot.xz,offsetFoot.xz)*4.-abs(offsetFoot.y)*2.);\n#include <opaque_fragment>',
          );
        shader.fragmentShader =
          skyRadiance +
          '\nuniform vec3 foot;uniform float mistLimit;varying vec3 mistPoint;varying float mistOpacity;\n' +
          shader.fragmentShader
            .replace('#include <fog_fragment>', '')
            .replace('#include <tonemapping_fragment>', mist + '\n#include <tonemapping_fragment>');
      };
      m.customProgramCacheKey = () =>
        m === floor?.material ? 'floor' : m.name === 'Trail canvas' ? 'gear' : 'forest';
      m.needsUpdate = true;
    }
  }, [scene, params]);
  useFrame(({ camera }, delta) => {
    const state = useGame.getState();
    if (state.screen === 'play') time.current = (time.current + Math.min(delta, 1)) % cycleLength;
    const t = time.current,
      { angle, height, light, warm } = sunAt(t);
    if (Math.abs(state.daylight - t) > 0.5) state.set({ daylight: t });
    params.solarLight.value = light;
    params.warm.value = warm;
    params.mistTime.value = t;
    params.mistLimit.value = quality === 'Low' ? 51 : quality === 'Medium' ? 62 : 74;
    const direction = params.towardSun.value.set(Math.cos(angle), height, -0.46).normalize();
    const key = sun.current!,
      sky = ambient.current!;
    key.position.copy(camera.position).addScaledVector(direction, 52);
    key.target.position.copy(camera.position);
    key.target.updateMatrixWorld();
    key.color.copy(colors[3]).lerp(colors[4], warm);
    key.intensity = 3.4 * light * T.MathUtils.smoothstep(height, -0.17, 0.22);
    sky.color.copy(colors[6]).lerp(colors[5], light);
    sky.intensity = 0.83 + light * 1.04;
    moon.current!.intensity = 0.85 * (1 - light);
    scene
      .fog!.color.copy(colors[1])
      .lerp(colors[0], light)
      .lerp(colors[2], warm * 0.3);
    params.haze.value.copy(scene.fog!.color);
    lamp.current!.position.copy(camera.position);
    lamp.current!.intensity = 1.4 + 9 * (1 - light);
  });
  const resolution = quality === 'Ultra' ? 2048 : 1024;
  return (
    <>
      <fogExp2 attach="fog" args={['#99b1ac', 0.014]} />
      <mesh name="Basin sky" frustumCulled={false} renderOrder={100}>
        <sphereGeometry args={[1, 48, 24]} />
        <primitive object={skyMaterial} attach="material" />
      </mesh>
      <hemisphereLight ref={ambient} args={['#e1f6ed', '#778269', 1.3]} />
      <directionalLight
        ref={sun}
        key={resolution}
        castShadow={quality !== 'Low'}
        shadow-mapSize-width={resolution}
        shadow-mapSize-height={resolution}
        shadow-radius={3}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={23}
        shadow-camera-bottom={-23}
        shadow-camera-far={102}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      <directionalLight ref={moon} position={[-22, 30, 8]} color="#8ab7ff" />
      <pointLight ref={lamp} color="#ffba75" distance={10} decay={1.4} />
    </>
  );
}
