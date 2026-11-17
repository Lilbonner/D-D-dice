"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import * as THREE from "three";
import { gsap, useGSAP } from "@/lib/gsap";
import { UVS, drawFaceAtlas, orientationFor } from "./d20Math";

const RADIUS = 0.8;
const TURN = Math.PI * 2;
const GOLD = new THREE.Color("#d4a24c");
const CRIMSON = new THREE.Color("#b3261e");

type Roll = { id: number; d20: number; crit: boolean; fumble: boolean };
type Props = { roll: Roll | null; reduceMotion: boolean; onSettled: () => void; onRequestRoll: () => void };

export function D20({ roll, reduceMotion, onSettled, onRequestRoll }: Props) {
  const mesh = useRef<THREE.Mesh>(null!);
  const material = useRef<THREE.MeshStandardMaterial>(null!);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  // Компонент грузится только на клиенте (ssr: false), поэтому document здесь доступен.
  const atlas = useMemo(() => drawFaceAtlas(), []);

  // До первого кадра кость лежит гранью «20» к камере.
  useLayoutEffect(() => {
    mesh.current.quaternion.copy(orientationFor(20, mesh.current, camera));
    invalidate();
  }, [camera, invalidate]);

  useGSAP(
    () => {
      if (!roll) return;
      const m = mesh.current;
      const target = new THREE.Euler().setFromQuaternion(orientationFor(roll.d20, m, camera));
      // onUpdate: invalidate — канвас в режиме "demand", без этого кадры не рисуются.
      const tl = gsap.timeline({ onUpdate: invalidate, onComplete: onSettled });

      if (reduceMotion) {
        tl.set(m.rotation, { x: target.x, y: target.y, z: target.z });
        return;
      }

      // Поворот на угол + 2πk тот же самый, а числа не растут от броска к броску.
      m.rotation.set(m.rotation.x % TURN, m.rotation.y % TURN, m.rotation.z % TURN);
      // Обороты через Euler: у кватерниона «+2π» — та же ориентация, и slerp не крутил бы кость.
      tl.to(m.position, { y: 1.2, duration: 0.35, ease: "power2.out" })
        .to(m.rotation, { x: target.x + 2 * TURN, y: target.y + TURN, z: target.z, duration: 1.3, ease: "power3.out" }, "<")
        .to(m.position, { y: 0, duration: 0.6, ease: "bounce.out" }, "-=0.6");

      if (roll.crit || roll.fumble) {
        material.current.emissive.copy(roll.crit ? GOLD : CRIMSON);
        tl.to(material.current, { emissiveIntensity: 1.2, duration: 0.15, yoyo: true, repeat: 1 });
      }
    },
    // revertOnUpdate по умолчанию false: следующий бросок стартует из текущего положения, без отката.
    { dependencies: [roll?.id] },
  );

  return (
    <mesh
      ref={mesh}
      onClick={onRequestRoll}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <icosahedronGeometry args={[RADIUS, 0]}>
        {/* Своя UV-развёртка: каждая грань смотрит в свою ячейку атласа. */}
        <bufferAttribute attach="attributes-uv" args={[UVS, 2]} />
      </icosahedronGeometry>
      <meshStandardMaterial ref={material} roughness={0.35} metalness={0.3} emissive="#000" emissiveIntensity={0}>
        {/* Без SRGBColorSpace цвета атласа будут выцветшими. */}
        <canvasTexture attach="map" args={[atlas]} colorSpace={THREE.SRGBColorSpace} anisotropy={4} />
      </meshStandardMaterial>
    </mesh>
  );
}
