'use client';
import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { progress } from '@/lib/progress';
import { overlays, fallbackImage } from './Overlays';
import HeroPhotoDepth from './scenes/HeroPhotoDepth';
import TextReveal from './scenes/TextReveal';
import ServiceRing from './scenes/ServiceRing';
import PortraitSpotlight from './scenes/PortraitSpotlight';
import PhotoGalleryDepth from './scenes/PhotoGalleryDepth';
import StepsPath from './scenes/StepsPath';
import LogoWall from './scenes/LogoWall';
import LocationMap from './scenes/LocationMap';
import CtaFinale from './scenes/CtaFinale';

const stages = {
  'hero-photo-depth': HeroPhotoDepth,
  'hero-object': TextReveal,
  'text-reveal': TextReveal,
  'service-ring': ServiceRing,
  'portrait-spotlight': PortraitSpotlight,
  'photo-gallery-depth': PhotoGalleryDepth,
  'steps-path': StepsPath,
  'logo-wall': LogoWall,
  'trust-badges': TextReveal,
  'location-map': LocationMap,
  'cta-finale': CtaFinale,
};

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function Experience({ scenes, theme }) {
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState('3d'); // '3d' | 'flat'
  const [veil, setVeil] = useState(false);
  const sections = useRef([]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!hasWebGL() || reduce) setMode('flat');
  }, []);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;

    const triggers = sections.current.flatMap((el, i) => {
      const id = scenes[i].id;
      return [
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            progress[id] = self.progress;
            el.style.setProperty('--p', self.progress.toFixed(4));
          },
          onRefresh: (self) => el.style.setProperty('--p', self.progress.toFixed(4)),
        }),
        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => self.isActive && setActive(i),
        }),
      ];
    });
    return () => {
      triggers.forEach((t) => t.kill());
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [scenes]);

  // A short fade between scenes hides the cut from one 3D set to the next.
  useEffect(() => {
    setVeil(true);
    const t = setTimeout(() => setVeil(false), 260);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <>
      {mode === '3d' && (
        <div className={`stage ${veil ? 'stage--veil' : ''}`} aria-hidden="true">
          <Canvas dpr={[1, 1.75]} camera={{ fov: 45, position: [0, 0, 8], near: 0.1, far: 200 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
            <color attach="background" args={[theme.colors.background]} />
            <ambientLight intensity={0.9} />
            <directionalLight position={[5, 8, 6]} intensity={1.6} />
            <directionalLight position={[-6, -2, 4]} intensity={0.5} color={theme.colors.primary} />
            {scenes.map((s, i) => {
              const Stage = stages[s.type] || TextReveal;
              // Mount the active scene and its neighbours so textures are ready before you arrive.
              if (Math.abs(i - active) > 1) return null;
              return (
                <Suspense key={s.id} fallback={null}>
                  <group visible={i === active}>
                    <Stage scene={s} theme={theme} active={i === active} />
                  </group>
                </Suspense>
              );
            })}
          </Canvas>
        </div>
      )}
      <main className={`story story--${mode}`}>
        {scenes.map((s, i) => {
          const Ov = overlays[s.type];
          const img = mode === 'flat' ? fallbackImage(s) : null;
          return (
            <section
              key={s.id}
              id={s.id}
              ref={(el) => (sections.current[i] = el)}
              className={`scene scene--${s.type}`}
              style={{ height: `${(s.scrollLength + 1) * 100}vh`, '--p': 0 }}
            >
              <div className="sticky" style={img ? { backgroundImage: `url(${img})` } : undefined}>
                {Ov && <Ov c={s.content} />}
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}
