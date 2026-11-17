"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { useReducedMotion } from "motion/react";

const ScrollScene = dynamic(() => import("./ScrollScene"), { ssr: false });

export function ScrollStory() {
  const section = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <section ref={section} aria-labelledby="story-title" className="relative h-svh overflow-hidden bg-[#101018]">
      <ScrollScene trigger={section} reduceMotion={reduceMotion} />
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-start gap-3 px-5 pt-24 sm:px-10">
        <h2 id="story-title" className="text-3xl font-semibold sm:text-4xl">
          Скролл крутит 3D
        </h2>
        <p className="max-w-sm text-muted">
          Секция закреплена (pin), а GSAP со scrub поворачивает объект three.js и приближает камеру.
        </p>
      </div>
    </section>
  );
}
