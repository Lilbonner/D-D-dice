"use client";

import { useRef, type ComponentProps, type RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { gsap, useGSAP } from "@/lib/gsap";
import { D20 } from "./D20";

type Props = ComponentProps<typeof D20> & { trigger: RefObject<HTMLElement | null> };

// 8 «рун» по кругу — маленькие бруски вместо Unicode-символов, которых нет в шрифтах.
const RUNES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

export default function DiceScene(props: Props) {
  return (
    <div className="absolute inset-0">
      {/* "demand": кадр рисуется только по invalidate(), а не 60 раз в секунду. */}
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 0, 5.5], fov: 40 }}>
        <Table {...props} />
      </Canvas>
    </div>
  );
}

function Table({ trigger, ...dice }: Props) {
  const torch = useRef<THREE.PointLight>(null!);
  const ring = useRef<THREE.Group>(null!);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  // На узком или невысоком экране уменьшаем кость вместе с кольцом и тенью:
  // интерфейс сверху и снизу занимает фиксированные пиксели, и кость не должна под него залезать.
  const viewportWidth = useThree((state) => state.viewport.width);
  const heightPx = useThree((state) => state.size.height);
  const fit = Math.min(1, viewportWidth / 4.5, heightPx / 1000);

  useGSAP(
    () => {
      if (dice.reduceMotion) return;
      // from(), а не to(): в JSX сцена уже в конечном виде, и без таймлайна (reduced motion) она остаётся красивой.
      gsap
        .timeline({
          onUpdate: () => invalidate(),
          scrollTrigger: { trigger: trigger.current, start: "top top", end: "+=120%", pin: true, scrub: 1 },
        })
        // Камера движется только по Z: направление «кость → камера» почти не меняется,
        // а точный поворот грани считается в момент броска от текущей позиции камеры.
        .from(camera.position, { z: 10, ease: "none" })
        .from(torch.current, { intensity: 0, ease: "none" }, "<")
        .from(ring.current.rotation, { y: -Math.PI, ease: "none" }, "<");
    },
    // revertOnUpdate: если пользователь включит reduced motion, pin и таймлайн откатятся.
    { dependencies: [dice.reduceMotion], revertOnUpdate: true },
  );

  return (
    <>
      <ambientLight intensity={0.3} />
      <directionalLight position={[2, 4, 5]} intensity={1.5} />
      <pointLight ref={torch} position={[-2.5, 1.5, 2]} intensity={25} color="#ff8a3d" />
      {/* Группа только сдвигает и масштабирует: вращение принадлежит таймлайну броска.
          Чуть выше центра — нижний блок интерфейса выше верхнего. */}
      <group scale={fit} position-y={0.25}>
        <D20 {...dice} />
        <group ref={ring} position-y={-1.05}>
          <mesh rotation-x={-Math.PI / 2}>
            <torusGeometry args={[1.25, 0.015, 6, 64]} />
            <RuneMaterial />
          </mesh>
          <mesh rotation-x={-Math.PI / 2}>
            <torusGeometry args={[1.45, 0.015, 6, 64]} />
            <RuneMaterial />
          </mesh>
          {RUNES.map((angle) => (
            <mesh key={angle} position={[Math.cos(angle) * 1.35, 0, Math.sin(angle) * 1.35]} rotation-y={-angle}>
              <boxGeometry args={[0.05, 0.02, 0.14]} />
              <RuneMaterial />
            </mesh>
          ))}
        </group>
        {/* Мягкая тень без shadow maps; в режиме "demand" перерисовывается вместе с кадром. */}
        <ContactShadows position-y={-1.1} opacity={0.6} blur={2.5} scale={6} far={3} />
      </group>
    </>
  );
}

function RuneMaterial() {
  return <meshStandardMaterial color="#d4a24c" emissive="#d4a24c" emissiveIntensity={0.6} metalness={0.5} roughness={0.4} />;
}
