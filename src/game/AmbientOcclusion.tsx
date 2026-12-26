import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Vector2 } from 'three';
import { useGame } from '../store';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export default function AmbientOcclusion() {
  const { gl, scene, camera, size, viewport } = useThree();
  const quality = useGame((s) => s.prefs.quality);
  const pipeline = useMemo(() => {
    const composer = new EffectComposer(gl);
    const occlusion =
      quality === 'Ultra' ? new SSAOPass(scene, camera, 1, 1, 12) : new RenderPass(scene, camera);
    if (occlusion instanceof SSAOPass) {
      occlusion.kernelRadius = 3.5;
      occlusion.minDistance = 0.001;
      occlusion.maxDistance = 0.06;
    }
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.34, 0.55, 0.86);
    const output = new OutputPass();
    composer.addPass(occlusion);
    composer.addPass(bloom);
    composer.addPass(output);
    return { composer, occlusion, bloom, output };
  }, [gl, scene, camera, quality]);
  useEffect(() => {
    pipeline.composer.setPixelRatio(viewport.dpr);
    pipeline.composer.setSize(size.width, size.height);
  }, [pipeline, size.width, size.height, viewport.dpr]);
  useEffect(
    () => () => {
      pipeline.occlusion.dispose();
      pipeline.bloom.dispose();
      pipeline.output.dispose();
      pipeline.composer.dispose();
    },
    [pipeline],
  );
  useFrame((_, dt) => pipeline.composer.render(dt), 1);
  return null;
}
