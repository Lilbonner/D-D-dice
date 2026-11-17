"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { MotionLink } from "@/components/MotionLink";
import { useBattle } from "@/components/battle/BattleContext";
import { DRAGON_MAX_HP } from "@/lib/dnd";

// WebGL есть только в браузере: сцену не рендерим на сервере и грузим отдельным чанком,
// чтобы three.js не попал в основной бандл и не мешал LCP. Пока грузится — постер.
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => <Poster />,
});

function Poster() {
  // Пока чанк грузится, в глубине логова тлеет уголёк.
  return <div className="h-full w-full bg-[radial-gradient(circle_at_50%_40%,#ff7a2f33,transparent_30%)]" />;
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  // Когда hero ушёл с экрана, сцена перестаёт рендерить кадры.
  const inView = useInView(ref);
  const reduceMotion = useReducedMotion() ?? false;
  // HP общий для всей страницы: бой ниже меняет его, а hero показывает.
  const hp = useBattle().state.hp;

  return (
    <section
      id="hero"
      ref={ref}
      aria-labelledby="hero-title"
      className="relative h-svh overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#3a1408,transparent_65%)]"
    >
      <div className="absolute inset-0">
        <HeroScene active={inView} reduceMotion={reduceMotion} />
      </div>

      {/* pointer-events-none: мышь проходит сквозь текст к канвасу (слежение, hover, клик). */}
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end gap-4 px-5 pb-12 sm:gap-6 sm:px-10 sm:pb-20">
        <HpBadge hp={hp} />
        <h1 id="hero-title" className="max-w-3xl font-display text-5xl font-bold leading-none sm:text-7xl">
          Разбуди <span className="text-ember">дракона</span>
        </h1>
        <p className="max-w-md text-muted">
          Наведи курсор — Игнис следит за тобой. Кликни — и он дохнёт огнём.
          <span className="mt-1 block text-xs">Огонь — 160 частиц в одном InstancedMesh, это один draw call.</span>
        </p>
        <MotionLink
          href="#battle"
          className="pointer-events-auto w-fit rounded-full bg-gold px-6 py-3 font-semibold text-background"
          whileHover={{ scale: 1.05, backgroundColor: "#ff7a2f" }}
          whileTap={{ scale: 0.95 }}
        >
          Бросить d20
        </MotionLink>
      </div>
    </section>
  );
}

function HpBadge({ hp }: { hp: number }) {
  return (
    <div className="w-44 rounded-md border border-gold/40 bg-background/70 px-3 py-1.5 font-display text-sm">
      {hp > 0 ? `Игнис · HP ${hp}/${DRAGON_MAX_HP}` : "Игнис повержен"}
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/50">
        {/* scaleX, а не width: transform не вызывает layout. */}
        <div
          className="h-full origin-left bg-crimson transition-transform duration-500"
          style={{ transform: `scaleX(${hp / DRAGON_MAX_HP})` }}
        />
      </div>
    </div>
  );
}
