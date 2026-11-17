"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const COUNT = 160;
// Цвет по возрасту частицы: белое ядро → оранжевый → чёрный.
const HOT = new THREE.Color("#fff3b0");
const FLAME = new THREE.Color("#ff6a00");
const SMOKE = new THREE.Color("#000000");

// Пул частиц создаётся один раз; живая частица — та, у которой age < life.
const PARTICLES = Array.from({ length: COUNT }, () => ({
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  age: 0,
  life: 0,
}));

// Вспомогательные объекты, чтобы не создавать новые каждый кадр.
const dummy = new THREE.Object3D();
const color = new THREE.Color();
const direction = new THREE.Vector3();

type Props = { mouthRef: RefObject<THREE.Object3D>; fireRef: RefObject<number> };

export function FireBreath({ mouthRef, fireRef }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  // Кольцевой индекс: новая частица занимает место самой старой.
  const next = useRef(0);

  // До первого кадра все инстансы схлопнуты (scale 0) — иначе в центре сцены висели бы 160 «камней».
  useLayoutEffect(() => {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < COUNT; i++) {
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, SMOKE);
    }
  }, []);

  useFrame((_, delta) => {
    const firing = fireRef.current > 0;
    // Огня нет — не гоняем 160 матриц впустую.
    if (!firing && PARTICLES.every((p) => p.age >= p.life)) return;

    if (firing) {
      const mouth = mouthRef.current;
      // Мировое направление пасти: голова повёрнута шеей, Float и масштабом группы.
      mouth.getWorldDirection(direction);
      for (let n = Math.ceil(180 * delta); n > 0; n--) {
        const p = PARTICLES[next.current];
        next.current = (next.current + 1) % COUNT;
        // Math.random здесь допустим: это колбэк кадра, а не рендер.
        mouth.getWorldPosition(p.position);
        // Направление пасти × (3..4) плюс разброс ±0.4 по каждой оси.
        p.velocity
          .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .multiplyScalar(0.8)
          .addScaledVector(direction, 3 + Math.random());
        p.age = 0;
        p.life = 0.6 + Math.random() * 0.3;
      }
    }

    PARTICLES.forEach((p, i) => {
      p.age += delta;
      const t = p.age / p.life;
      if (t >= 1) {
        dummy.scale.setScalar(0);
      } else {
        p.velocity.y += 0.8 * delta; // горячий воздух поднимается
        p.position.addScaledVector(p.velocity, delta);
        dummy.position.copy(p.position);
        dummy.scale.setScalar(0.06 + 0.19 * t);
        // Аддитивное смешивание: чёрный невидим, поэтому «затухание» — это просто уход цвета в чёрный.
        if (t < 0.5) color.lerpColors(HOT, FLAME, t * 2);
        else color.lerpColors(FLAME, SMOKE, (t - 0.5) * 2);
        mesh.current.setColorAt(i, color);
      }
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;
  });

  return (
    // frustumCulled={false}: bounding sphere считается один раз, улетевшие частицы иначе пропадали бы.
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}
