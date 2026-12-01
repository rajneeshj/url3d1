'use client';
import { useTexture } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { asset } from '@/lib/data';
import { ease, lerp } from '@/lib/progress';
import { Dust, aspectOf, useScene } from './common';

// A real photo becomes a 2.5D relief: brightness and distance from centre push vertices toward the
// camera, so a slow dolly-in gives parallax without needing a separate depth map.
const vertex = /* glsl */ `
  uniform sampler2D map; uniform float depth; uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 c = texture2D(map, uv).rgb;
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    float bulge = 1.0 - smoothstep(0.0, 0.75, length(uv - 0.5));
    vec3 p = position;
    p.z += depth * (0.9 * bulge + 0.35 * lum) + sin(uTime * 0.4 + uv.x * 3.0) * 0.015;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const fragment = /* glsl */ `
  uniform sampler2D map; uniform float overlay; uniform float fade;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    float v = smoothstep(0.85, 0.25, length(vUv - 0.5));
    c *= (1.0 - overlay * 0.7) * mix(0.55, 1.0, v);
    gl_FragColor = vec4(c, fade);
    #include <colorspace_fragment>
  }`;

export default function HeroPhotoDepth({ scene, active }) {
  const tex = useTexture(asset(scene.content.image));
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = aspectOf(tex);
  const h = 5;
  const w = h * aspect;
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: tex },
          depth: { value: (scene.params?.depthStrength ?? 0.5) * 1.6 },
          overlay: { value: scene.params?.overlay ?? 0.4 },
          fade: { value: 1 },
          uTime: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
      }),
    [tex, scene.params],
  );
  const move = scene.camera?.move;
  useScene(scene.id, active, (p, { camera, clock }) => {
    const t = ease(p);
    material.uniforms.uTime.value = clock.elapsedTime;
    if (move === 'crane-up') camera.position.set(0, lerp(-1.5, 1.2, t), lerp(6.5, 4, t));
    else if (move === 'orbit') camera.position.set(Math.sin(t * 0.6) * 5, 0.2, Math.cos(t * 0.6) * 5);
    else camera.position.set(lerp(0, 0.4, t), lerp(0.1, -0.2, t), lerp(6.8, 2.6, t));
    camera.lookAt(0, 0, 0);
  });
  return (
    <group>
      <mesh material={material}>
        <planeGeometry args={[w, h, 220, Math.round(220 / aspect)]} />
      </mesh>
      {scene.params?.particles !== 'none' && <Dust count={500} color="#ffffff" size={0.025} spread={[w, h, 5]} />}
    </group>
  );
}
