'use client';
import { useTexture } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { asset } from '@/lib/data';
import { ease, lerp } from '@/lib/progress';
import { Blobs, aspectOf, useScene } from './common';

// A portrait in an arch frame; a soft band of light sweeps across it as you scroll.
const fragment = /* glsl */ `
  uniform sampler2D map; uniform float sweep; uniform vec3 tint; uniform float frame;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv;
    // arch mask: rectangle with a semicircle on top
    float inside = 1.0;
    if (frame > 0.5) {
      vec2 c = vec2(0.5, 0.62);
      if (uv.y > c.y) inside = step(length((uv - c) * vec2(1.0, 0.76 / 0.5)), 0.5);
    } else if (frame > -0.5 && frame < 0.5) {
      inside = step(length(uv - 0.5), 0.5);
    }
    if (inside < 0.5) discard;
    vec3 c = texture2D(map, uv).rgb;
    float band = exp(-pow((uv.x + uv.y * 0.4 - sweep) * 5.0, 2.0));
    c = c * 0.88 + tint * band * 0.35;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
const vertex = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

export default function PortraitSpotlight({ scene, theme, active }) {
  const tex = useTexture(asset(scene.content.image));
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = aspectOf(tex);
  const light = { warm: '#ffd9a8', cool: '#cfe8ff', brand: theme.colors.primary }[scene.params?.light || 'warm'];
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: tex },
          sweep: { value: -0.5 },
          tint: { value: new THREE.Color(light) },
          frame: { value: { arch: 1, circle: 0, rect: -1 }[scene.params?.frame || 'arch'] },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    [tex, light, scene.params],
  );
  useScene(scene.id, active, (p, { camera }) => {
    const t = ease(p);
    material.uniforms.sweep.value = lerp(-0.6, 1.8, p);
    camera.position.set(lerp(-0.8, 0, t), lerp(0.3, 0, t), lerp(9, 6.2, t));
    camera.lookAt(-1.6, 0, 0);
  });
  const h = 4.2;
  return (
    <group>
      <mesh position={[-2.6, 0, 0]} material={material}>
        <planeGeometry args={[h * Math.min(aspect, 0.85), h]} />
      </mesh>
      <mesh position={[-2.6, 0, -0.05]}>
        <planeGeometry args={[h * Math.min(aspect, 0.85) + 0.25, h + 0.25]} />
        <meshBasicMaterial color={theme.colors.primary} transparent opacity={0.25} />
      </mesh>
      <group position={[0, 0, -3]}>
        <Blobs colors={[theme.colors.primary, theme.colors.surface || '#ffffff']} count={4} />
      </group>
    </group>
  );
}
