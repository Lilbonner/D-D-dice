"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { MotionLink } from "@/components/MotionLink";

// WebGL есть только в браузере: сцену не рендерим на сервере и грузим отдельным чанком,
// чтобы three.js не попал в основной бандл и не мешал LCP. Пока грузится — постер.
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => <Poster />,
});

function Poster() {
  return <div className="h-full w-full bg-[radial-gradient(circle_at_50%_45%,#2a2363,transparent_60%)]" />;
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  // Когда hero ушёл с экрана, сцена перестаёт рендерить кадры.
  const inView = useInView(ref);
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <section ref={ref} aria-labelledby="hero-title" className="relative h-svh overflow-hidden">
      <div className="absolute inset-0">
        <HeroScene active={inView} reduceMotion={reduceMotion} />
      </div>

      {/* pointer-events-none: мышь проходит сквозь текст к канвасу (hover и параллакс). */}
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end gap-6 px-5 pb-16 sm:px-10 sm:pb-24">
        <h1 id="hero-title" className="max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">
          Сайты, которые <span className="text-accent">двигаются</span>
        </h1>
        <p className="max-w-md text-muted">
          Наведи курсор на фигуру и кликни по ней. На фоне 3000 кубов, и все они рисуются за один draw call.
        </p>
        <MotionLink
          href="/work"
          className="pointer-events-auto w-fit rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          Смотреть работы
        </MotionLink>
      </div>
    </section>
  );
}
