"use client";

import { useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import * as THREE from "three";
import { useBattle } from "@/components/battle/BattleContext";

const { damp, lerp } = THREE.MathUtils;
const v2 = ([x, y]: number[]) => new THREE.Vector2(x, y);
const v3 = ([x, y, z]: number[]) => new THREE.Vector3(x, y, z);

// Грушевидный профиль туловища (x — радиус, y — высота); latheGeometry вращает его вокруг Y.
const BODY_PROFILE = [[0, -1], [0.55, -0.92], [0.75, -0.5], [0.7, 0], [0.55, 0.45], [0.35, 0.8], [0, 0.95]].map(v2);

// Хвост обвивает основание спереди; кончик-конус повёрнут по касательной в конце кривой.
const TAIL = new THREE.CatmullRomCurve3(
  [[0, -0.85, -0.55], [0.75, -0.92, -0.35], [1, -0.95, 0.3], [0.55, -0.97, 0.8], [-0.15, -0.97, 0.95]].map(v3),
);
const TAIL_END = TAIL.getTangent(1);
const TAIL_TIP = TAIL.getPoint(1).addScaledVector(TAIL_END, 0.12);
const TAIL_TIP_ROTATION = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), TAIL_END);

// Перепонка крыла: передний край к кончику, «фестоны» по нижнему краю.
const WING_POINTS = [[0, 0], [1.7, 0.9], [1.9, -0.1], [1.4, 0.1], [1.05, -0.35], [0.65, -0.05], [0.3, -0.4]];
const WING = new THREE.Shape(WING_POINTS.map(v2));
// «Пальцы» — тонкие цилиндры от плеча к выступам перепонки.
const FINGERS = [WING_POINTS[1], WING_POINTS[2], WING_POINTS[4]].map(([x, y]) => ({
  x,
  y,
  length: Math.hypot(x, y),
  // Цилиндр вытянут по Y: поворачиваем его по направлению на точку.
  angle: Math.atan2(y, x) - Math.PI / 2,
}));

type Props = {
  mouthRef: RefObject<THREE.Object3D>;
  fireRef: RefObject<number>;
  reduceMotion: boolean;
};

export function Dragon({ mouthRef, fireRef, reduceMotion }: Props) {
  const body = useRef<THREE.Group>(null!);
  const neck = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const jaw = useRef<THREE.Group>(null!);
  const wingL = useRef<THREE.Group>(null!);
  const wingR = useRef<THREE.Group>(null!);
  const eyeL = useRef<THREE.MeshStandardMaterial>(null!);
  const eyeR = useRef<THREE.MeshStandardMaterial>(null!);
  const time = useRef(0);
  // State меняется только по событиям (hover), а не каждый кадр.
  const [hovered, setHovered] = useState(false);
  // Контекст доступен внутри <Canvas>: R3F 9 пробрасывает его сам.
  const defeated = useBattle().state.hp <= 0;
  useCursor(hovered && !defeated);
  // viewport.width — ширина экрана в единицах сцены. На телефоне дракон меньше и выше текста,
  // на широком экране — правее, чтобы не прятаться за заголовком.
  const width = useThree((s) => s.viewport.width);
  const fit = Math.min(0.85, width / 5.5);

  useFrame((state, delta) => {
    // Выдох отсчитывает дракон, FireBreath только читает fireRef.
    if (fireRef.current > 0) fireRef.current -= delta;
    const exhaling = fireRef.current > 0;
    // Во время выдоха крылья машут вдвое чаще.
    time.current += delta * (exhaling ? 2 : 1);

    // Голова следит за курсором; шея берёт 40% поворота, голова — остальное: поворот идёт «от шеи».
    const tracking = !reduceMotion && !defeated;
    const yaw = tracking ? state.pointer.x * 0.7 : 0;
    const pitch = defeated ? 0.6 : tracking ? -state.pointer.y * 0.35 : 0;
    // damp = lerp с долей 1 - e^(-λ·delta): скорость догоняния не зависит от FPS.
    neck.current.rotation.y = damp(neck.current.rotation.y, yaw * 0.4, 4, delta);
    neck.current.rotation.x = damp(neck.current.rotation.x, pitch * 0.4, 4, delta);
    head.current.rotation.y = damp(head.current.rotation.y, yaw * 0.6, 4, delta);
    head.current.rotation.x = damp(head.current.rotation.x, pitch * 0.6, 4, delta);
    jaw.current.rotation.x = damp(jaw.current.rotation.x, exhaling && !reduceMotion ? 0.5 : 0, 10, delta);

    if (!reduceMotion) {
      const flap = defeated ? -0.35 : 0.25 + Math.sin(time.current * 2) * 0.25;
      wingR.current.rotation.z = damp(wingR.current.rotation.z, flap, 8, delta);
      wingL.current.rotation.z = -wingR.current.rotation.z;
      body.current.scale.y = 1 + Math.sin(time.current * 1.5) * 0.015;
    }

    // Глаза: hover и выдох разжигают, поражение гасит. С reduced motion — сразу (t = 1).
    const t = reduceMotion ? 1 : 1 - Math.exp(-8 * delta);
    const glow = defeated ? 0 : exhaling ? 6 : hovered ? 4 : 1.5;
    for (const eye of [eyeL.current, eyeR.current]) eye.emissiveIntensity = lerp(eye.emissiveIntensity, glow, t);
  });

  return (
    // Внешняя группа — адаптивный масштаб, body — анимация дыхания.
    <group
      scale={fit}
      position={[Math.max(0, width / 2 - 2.2), (1 - fit) * 1.6, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={() => {
        if (!defeated) fireRef.current = 1.2;
      }}
    >
      <group ref={body}>
        <mesh>
          <latheGeometry args={[BODY_PROFILE, 10]} />
          <Scales />
        </mesh>
        {/* Брюхо */}
        <mesh position={[0, -0.25, 0.42]} scale={[0.48, 0.7, 0.32]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#c8913a" roughness={0.8} flatShading />
        </mesh>
        {/* Передние лапы */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.35, -0.7, 0.5]} rotation-x={0.25}>
            <capsuleGeometry args={[0.13, 0.45, 2, 6]} />
            <Scales />
          </mesh>
        ))}
        {/* Задние лапы — сплюснутые сферы */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.62, -0.78, 0.1]} scale={[0.32, 0.25, 0.5]}>
            <sphereGeometry args={[1, 8, 6]} />
            <Scales />
          </mesh>
        ))}
        {/* Хвост */}
        <mesh>
          <tubeGeometry args={[TAIL, 24, 0.11, 6]} />
          <Scales />
        </mesh>
        <mesh position={TAIL_TIP} quaternion={TAIL_TIP_ROTATION}>
          <coneGeometry args={[0.13, 0.3, 6]} />
          <Scales />
        </mesh>

        {/* Крылья: группы-шарниры на плечах; левое — то же крыло, отражённое scale-x={-1}. */}
        <group ref={wingR} position={[0.3, 0.45, -0.3]} rotation-z={0.25}>
          <Wing />
        </group>
        <group ref={wingL} position={[-0.3, 0.45, -0.3]} rotation-z={-0.25}>
          <group scale-x={-1}>
            <Wing />
          </group>
        </group>

        {/* Шея → голова → челюсть: каждый шарнир поворачивает всё, что ниже по иерархии. */}
        <group ref={neck} position={[0, 0.75, 0.1]}>
          <mesh position={[0, 0.25, 0.1]} rotation-x={0.45}>
            <capsuleGeometry args={[0.2, 0.45, 2, 7]} />
            <Scales />
          </mesh>
          <group ref={head} position={[0, 0.6, 0.25]}>
            {/* Череп и морда вытянуты вдоль +Z, к камере */}
            <mesh rotation-x={Math.PI / 2}>
              <capsuleGeometry args={[0.25, 0.25, 2, 7]} />
              <Scales />
            </mesh>
            <mesh position={[0, -0.02, 0.38]} rotation-x={Math.PI / 2}>
              <coneGeometry args={[0.18, 0.45, 6]} />
              <Scales />
            </mesh>
            <group ref={jaw} position={[0, -0.17, 0]}>
              <mesh position={[0, 0, 0.25]}>
                <boxGeometry args={[0.26, 0.07, 0.5]} />
                <Scales />
              </mesh>
            </group>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.14, 0.22, -0.12]} rotation={[-0.7, 0, side * -0.3]}>
                <coneGeometry args={[0.06, 0.38, 5]} />
                <meshStandardMaterial color="#e8dcc0" roughness={0.6} flatShading />
              </mesh>
            ))}
            <mesh position={[-0.13, 0.1, 0.2]}>
              <sphereGeometry args={[0.05, 6, 4]} />
              <meshStandardMaterial ref={eyeL} color="#1a0a00" emissive="#ffb000" emissiveIntensity={1.5} />
            </mesh>
            <mesh position={[0.13, 0.1, 0.2]}>
              <sphereGeometry args={[0.05, 6, 4]} />
              <meshStandardMaterial ref={eyeR} color="#1a0a00" emissive="#ffb000" emissiveIntensity={1.5} />
            </mesh>
            {/* Точка пасти: отсюда FireBreath берёт мировую позицию и направление огня. */}
            <object3D ref={mouthRef} position={[0, -0.05, 0.6]} />
          </group>
        </group>
      </group>
    </group>
  );
}

function Scales() {
  return <meshStandardMaterial color="#8e1d14" roughness={0.7} flatShading />;
}

function Wing() {
  // Крыло отведено назад (поворот по Y), взмах — поворот шарнира по Z.
  return (
    <group rotation-y={0.5}>
      <mesh>
        <shapeGeometry args={[WING]} />
        <meshStandardMaterial color="#5a0f0b" roughness={0.8} side={THREE.DoubleSide} flatShading />
      </mesh>
      {FINGERS.map((f) => (
        <mesh key={f.angle} position={[f.x / 2, f.y / 2, 0]} rotation-z={f.angle}>
          <cylinderGeometry args={[0.035, 0.02, f.length, 5]} />
          <Scales />
        </mesh>
      ))}
    </group>
  );
}
