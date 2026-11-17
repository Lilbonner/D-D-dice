"use client";

import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Float, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { Dragon } from "./Dragon";
import { FireBreath } from "./FireBreath";

type Props = { active: boolean; reduceMotion: boolean };

export default function HeroScene({ active, reduceMotion }: Props) {
  // Точка пасти: Dragon вешает её на голову, FireBreath читает мировую позицию.
  const mouthRef = useRef<THREE.Object3D>(null!);
  // Сколько секунд ещё длится выдох: клик пишет, useFrame читает — без ре-рендеров.
  const fireRef = useRef(0);

  return (
    <Canvas
      // Не больше 2x: на 3x-экранах телефона это в 2,25 раза меньше пикселей, разницы на глаз почти нет.
      dpr={[1, 2]}
      camera={{ position: [0, 0.6, 7], fov: 40 }}
      // "never" — цикл рендера стоит, пока hero не виден.
      frameloop={active ? "always" : "never"}
    >
      <ambientLight intensity={0.25} />
      {/* Тёплый отсвет огня снизу-спереди и холодный контровой сзади-сверху. */}
      <pointLight position={[0, -1.5, 3]} intensity={30} color="#ff7a2f" />
      <directionalLight position={[-2, 4, -4]} intensity={2.5} color="#6b7cff" />
      <directionalLight position={[3, 3, 5]} intensity={0.6} />
      {/* Пока GLB качается, useGLTF «подвешивает» дракона — свет и искры уже на месте. */}
      <Suspense fallback={null}>
        <Float enabled={!reduceMotion} speed={1.5} rotationIntensity={0.1} floatIntensity={0.4}>
          <Dragon mouthRef={mouthRef} fireRef={fireRef} reduceMotion={reduceMotion} />
        </Float>
      </Suspense>
      {!reduceMotion && <FireBreath mouthRef={mouthRef} fireRef={fireRef} />}
      <Sparkles count={60} scale={[9, 5, 4]} size={3} speed={reduceMotion ? 0 : 0.3} color="#ffb347" />
    </Canvas>
  );
}
