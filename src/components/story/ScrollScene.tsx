"use client";

import { useRef, type RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { gsap, useGSAP } from "@/lib/gsap";

type Props = { trigger: RefObject<HTMLElement | null>; reduceMotion: boolean };

export default function ScrollScene({ trigger, reduceMotion }: Props) {
  return (
    <div className="absolute inset-0">
      {/* 'demand': кадр рисуется только когда что-то изменилось, а не 60 раз в секунду. */}
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 0, 6], fov: 45 }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 4, 5]} intensity={2.5} />
        <ScrollShape trigger={trigger} reduceMotion={reduceMotion} />
      </Canvas>
    </div>
  );
}

function ScrollShape({ trigger, reduceMotion }: Props) {
  const mesh = useRef<THREE.Mesh>(null!);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);

  useGSAP(
    () => {
      if (reduceMotion) return;
      gsap
        .timeline({
          // Каждый шаг анимации просит R3F отрисовать новый кадр.
          onUpdate: () => invalidate(),
          scrollTrigger: {
            trigger: trigger.current,
            start: "top top",
            end: "+=150%", // полторы высоты экрана прокрутки
            pin: true,
            scrub: 1, // анимация «догоняет» скролл за 1 секунду
          },
        })
        // GSAP анимирует обычные свойства объектов three.js.
        .to(mesh.current.rotation, { x: Math.PI, y: Math.PI * 2, ease: "none" })
        .to(camera.position, { z: 3.5, ease: "none" }, "<"); // "<" — одновременно с предыдущим
    },
    { dependencies: [reduceMotion] },
  );

  return (
    <mesh ref={mesh} position={[0, -0.6, 0]}>
      <icosahedronGeometry args={[1.4, 0]} />
      <meshStandardMaterial color="#ff7a59" flatShading roughness={0.4} />
    </mesh>
  );
}
