"use client";

import { Canvas } from "@react-three/fiber";
import { Knot } from "./Knot";
import { Particles } from "./Particles";

type Props = { active: boolean; reduceMotion: boolean };

export default function HeroScene({ active, reduceMotion }: Props) {
  return (
    <Canvas
      // Не больше 2x: на 3x-экранах телефона это в 2,25 раза меньше пикселей, разницы на глаз почти нет.
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6], fov: 45 }}
      // 'never' — цикл рендера стоит, пока hero не виден.
      frameloop={active ? "always" : "never"}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 4, 5]} intensity={2.5} />
      <pointLight position={[-4, -2, 2]} intensity={20} color="#ff7a59" />
      <Knot reduceMotion={reduceMotion} />
      <Particles reduceMotion={reduceMotion} />
    </Canvas>
  );
}
