"use client";

import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { gsap, useGSAP } from "@/lib/gsap";

const ITEMS = [
  { title: "3D на React Three Fiber", text: "Сцена — это JSX. Анимация идёт в useFrame через ref, без перерисовок React." },
  { title: "Скролл на GSAP", text: "ScrollTrigger связывает анимацию с прокруткой: появление, pin и scrub." },
  { title: "Микро на Motion", text: "Hover, tap и переходы между страницами — декларативно, через props." },
];

export function Approach() {
  const container = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reduceMotion) return;
      // scope: селектор ищет [data-reveal] только внутри этой секции.
      gsap.from("[data-reveal]", {
        y: 40,
        autoAlpha: 0, // opacity + visibility
        duration: 0.8,
        ease: "power3.out",
        stagger: 0.12,
        scrollTrigger: { trigger: container.current, start: "top 75%" },
      });
      // Cleanup не пишем: useGSAP сам откатит твины и ScrollTrigger при размонтировании.
    },
    { scope: container, dependencies: [reduceMotion] },
  );

  return (
    <section ref={container} aria-labelledby="approach-title" className="px-5 py-24 sm:px-10 sm:py-32">
      <h2 id="approach-title" data-reveal className="mb-10 text-3xl font-semibold sm:text-4xl">
        Как мы работаем
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {ITEMS.map((item) => (
          // GSAP двигает <li>, Motion — <article> внутри: так библиотеки не спорят за один transform.
          <li key={item.title} data-reveal>
            <motion.article
              className="h-full rounded-2xl border border-white/10 bg-white/5 p-6"
              whileHover={{ y: -6, borderColor: "rgba(109, 93, 252, 0.6)" }}
              whileTap={{ scale: 0.98 }}
            >
              <h3 className="mb-2 font-medium">{item.title}</h3>
              <p className="text-sm text-muted">{item.text}</p>
            </motion.article>
          </li>
        ))}
      </ul>
    </section>
  );
}
