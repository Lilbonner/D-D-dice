"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const COUNT = 3000;

// Случайные параметры считаем один раз при загрузке модуля, а не при рендере.
const PARTICLES = Array.from({ length: COUNT }, () => ({
  x: (Math.random() - 0.5) * 24,
  y: (Math.random() - 0.5) * 14,
  z: -3 - Math.random() * 12,
  speed: 0.3 + Math.random(),
  phase: Math.random() * Math.PI * 2,
  size: 0.03 + Math.random() * 0.06,
}));

// Один вспомогательный объект: через него собираем матрицу каждого инстанса.
const dummy = new THREE.Object3D();

// Записывает матрицы всех кубов в один буфер — GPU рисует их одним draw call.
function placeParticles(mesh: THREE.InstancedMesh, t: number) {
  PARTICLES.forEach((p, i) => {
    dummy.position.set(p.x, p.y + Math.sin(t * p.speed + p.phase) * 0.3, p.z);
    dummy.rotation.set(t * p.speed, t * p.speed * 0.5, 0);
    dummy.scale.setScalar(p.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

export function Particles({ reduceMotion }: { reduceMotion: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const time = useRef(0);

  // Начальная расстановка до первого кадра (нужна и при reduced motion).
  useLayoutEffect(() => placeParticles(mesh.current, 0), []);

  useFrame((_, delta) => {
    if (reduceMotion) return;
    time.current += delta;
    placeParticles(mesh.current, time.current);
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]}>
      <boxGeometry />
      <meshStandardMaterial color="#8f86ff" roughness={0.5} />
    </instancedMesh>
  );
}
