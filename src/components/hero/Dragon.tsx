"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useAnimations, useCursor, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useBattle } from "@/components/battle/BattleContext";

// Модель собрана скриптом blender/build_dragon.py. basePath нужен для GitHub Pages (сайт в подпапке).
const MODEL_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/models/dragon.glb`;
// Начинаем качать модель сразу при загрузке модуля, а не когда компонент впервые отрендерится.
useGLTF.preload(MODEL_URL);

// Через сколько секунд после клика голова в анимации Breath идёт вперёд — тогда и пускаем огонь.
const FIRE_DELAY = 0.55;
const FIRE_DURATION = 1;
const FADE = 0.3;

const { damp, lerp } = THREE.MathUtils;
const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();
const worldQuaternion = new THREE.Quaternion();

// Доворот кости вокруг мировой оси поверх позы, которую в этом кадре уже выставила анимация.
// Мировую ось переводим в локальные координаты кости и вращаем вокруг неё.
function rotateOnWorldAxis(bone: THREE.Object3D, worldAxis: THREE.Vector3, angle: number) {
  bone.getWorldQuaternion(worldQuaternion);
  axis.copy(worldAxis).applyQuaternion(worldQuaternion.invert());
  bone.rotateOnAxis(axis, angle);
}

type Props = {
  mouthRef: RefObject<THREE.Object3D>;
  fireRef: RefObject<number>;
  reduceMotion: boolean;
};

export function Dragon({ mouthRef, fireRef, reduceMotion }: Props) {
  const root = useRef<THREE.Group>(null!);
  // useGLTF подвешивает компонент (Suspense), пока файл не скачан и не разобран.
  const { scene, nodes, materials, animations } = useGLTF(MODEL_URL);
  // Миксер анимаций: actions — это клипы из Blender по именам (Idle, Flap, Breath, Defeated).
  const { actions, mixer } = useAnimations(animations, root);
  // Объекты three.js, которые меняем в кадре и эффектах. Значения, возвращённые хуками, мутировать
  // нельзя (правило React Compiler), поэтому раскладываем их в ref — как ref на <mesh> в JSX.
  const rig = useRef<{
    neck: THREE.Object3D;
    head: THREE.Object3D;
    eyes: THREE.MeshStandardMaterial;
    actions: typeof actions;
    mixer: THREE.AnimationMixer;
  }>(null!);
  const fireDelay = useRef(0);
  const yaw = useRef(0);
  const pitch = useRef(0);
  // State меняется только по событиям (hover, клик, конец анимации), а не каждый кадр.
  const [hovered, setHovered] = useState(false);
  const [breathing, setBreathing] = useState(false);
  const defeated = useBattle().state.hp <= 0;
  useCursor(hovered && !defeated);
  // viewport.width — ширина экрана в единицах сцены: на телефоне дракон меньше и выше текста,
  // на широком экране — правее, чтобы не прятаться за заголовком.
  const width = useThree((s) => s.viewport.width);
  // Размах крыльев модели ≈ 6.2 единицы — на узком экране он должен уместиться по ширине.
  const fit = Math.min(0.75, width / 6.6);

  // Кости и материалы ищем по именам из Blender (точки из имён GLTFLoader убирает: "Wing.L" → "WingL").
  // Точку пасти (пустышка Mouth на кости головы) отдаём FireBreath.
  useLayoutEffect(() => {
    rig.current = {
      neck: nodes.Neck2,
      head: nodes.Head,
      eyes: materials.Eyes as THREE.MeshStandardMaterial,
      actions,
      mixer,
    };
    mouthRef.current = nodes.Mouth;
  }, [nodes, materials, actions, mixer, mouthRef]);

  // Одна «базовая» анимация по состоянию; при смене — плавный переход (fadeOut старой, fadeIn новой).
  const base = defeated ? "Defeated" : breathing ? "Breath" : hovered ? "Flap" : "Idle";
  useEffect(() => {
    const action = rig.current.actions[base];
    if (reduceMotion || !action) return;
    const once = base === "Breath" || base === "Defeated";
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    // Одноразовые клипы замирают на последнем кадре, а не прыгают в исходную позу.
    action.clampWhenFinished = once;
    action.reset().fadeIn(FADE).play();
    return () => {
      action.fadeOut(FADE);
    };
  }, [base, reduceMotion]);

  // Breath доиграл — возвращаемся к Idle/Flap.
  useEffect(() => {
    const { mixer, actions } = rig.current;
    const onFinished = (e: { action: THREE.AnimationAction }) => {
      if (e.action === actions.Breath) setBreathing(false);
    };
    mixer.addEventListener("finished", onFinished);
    return () => mixer.removeEventListener("finished", onFinished);
  }, []);

  useFrame((state, delta) => {
    // Огонь стартует с задержкой — когда голова в анимации идёт вперёд. FireBreath только читает fireRef.
    if (fireDelay.current > 0) {
      fireDelay.current -= delta;
      if (fireDelay.current <= 0) fireRef.current = FIRE_DURATION;
    }
    if (fireRef.current > 0) fireRef.current -= delta;
    const exhaling = fireRef.current > 0;

    // Голова следит за курсором поверх анимации: миксер уже выставил кости в этом кадре
    // (useAnimations подписан на кадр раньше). Шея берёт 40% поворота, голова — 60%.
    if (!reduceMotion) {
      const tracking = !defeated;
      // damp = lerp с долей 1 - e^(-λ·delta): скорость догоняния не зависит от FPS.
      yaw.current = damp(yaw.current, tracking ? state.pointer.x * 0.6 : 0, 4, delta);
      pitch.current = damp(pitch.current, tracking ? -state.pointer.y * 0.3 : 0, 4, delta);
      for (const [bone, share] of [
        [rig.current.neck, 0.4],
        [rig.current.head, 0.6],
      ] as const) {
        rotateOnWorldAxis(bone, WORLD_Y, yaw.current * share);
        rotateOnWorldAxis(bone, WORLD_X, pitch.current * share);
      }
    }

    // Глаза: hover и выдох разжигают, поражение гасит. С reduced motion — сразу (t = 1).
    const eyes = rig.current.eyes;
    const t = reduceMotion ? 1 : 1 - Math.exp(-8 * delta);
    const glow = defeated ? 0 : exhaling ? 6 : hovered ? 4 : 1.5;
    eyes.emissiveIntensity = lerp(eyes.emissiveIntensity, glow, t);
  });

  return (
    <group
      ref={root}
      scale={fit}
      position={[Math.max(0, width / 2 - 2.8), -0.95 + (0.75 - fit) * 1.5, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={() => {
        if (defeated || breathing) return;
        // Reduced motion: без анимации и огня — только вспышка глаз.
        if (reduceMotion) {
          fireRef.current = 0.6;
          return;
        }
        setBreathing(true);
        fireDelay.current = FIRE_DELAY;
      }}
    >
      <primitive object={scene} />
    </group>
  );
}
