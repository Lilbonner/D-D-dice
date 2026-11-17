"use client";

import { useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import * as THREE from "three";

const BASE_COLOR = new THREE.Color("#6d5dfc");
const HOVER_COLOR = new THREE.Color("#ff7a59");
const { damp, lerp } = THREE.MathUtils;

export function Knot({ reduceMotion }: { reduceMotion: boolean }) {
  const mesh = useRef<THREE.Mesh>(null!);
  const material = useRef<THREE.MeshStandardMaterial>(null!);
  // State меняется только по событиям (hover/click), а не каждый кадр.
  const [hovered, setHovered] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  useCursor(hovered);
  // viewport.width — ширина экрана в единицах сцены. На телефоне она маленькая, уменьшаем фигуру.
  const fit = Math.min(1, useThree((state) => state.viewport.width) / 6);

  useFrame((state, delta) => {
    const m = mesh.current;

    if (!reduceMotion) {
      // Скорость в радианах в секунду: умножаем на delta, чтобы не зависеть от FPS.
      m.rotation.x += delta * 0.2;
      m.rotation.y += delta * 0.3;
      // Параллакс: state.pointer — позиция мыши в диапазоне -1..1.
      m.position.x = damp(m.position.x, state.pointer.x * 0.6, 3, delta);
      m.position.y = damp(m.position.y, state.pointer.y * 0.4, 3, delta);
    }

    // Плавный переход к целевому цвету и масштабу; с reduced motion — сразу.
    const t = reduceMotion ? 1 : 1 - Math.exp(-8 * delta);
    material.current.color.lerp(hovered ? HOVER_COLOR : BASE_COLOR, t);
    const targetScale = enlarged ? 1.25 : 1;
    m.scale.setScalar(lerp(m.scale.x, targetScale, t));
  });

  return (
    // Внешняя группа — адаптивный масштаб, внутренний mesh — анимация (масштаб по клику).
    <group scale={fit}>
      <mesh
        ref={mesh}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        onClick={() => setEnlarged((v) => !v)}
      >
        <torusKnotGeometry args={[1, 0.32, 200, 32]} />
        <meshStandardMaterial ref={material} color="#6d5dfc" roughness={0.25} metalness={0.6} />
      </mesh>
    </group>
  );
}
