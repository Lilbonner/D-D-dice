"use client";

import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { gsap, useGSAP } from "@/lib/gsap";
import { ATTACK_BONUS, DRAGON_AC } from "@/lib/dnd";

const RULES = [
  {
    title: "Бросок атаки",
    text: `Брось d20 и прибавь ${ATTACK_BONUS}. Сумма ≥ КД ${DRAGON_AC} — ты попал и наносишь 2d6 + 4 урона.`,
    file: "lib/dnd.ts: resolveAttack — чистая функция",
  },
  {
    title: "Натуральная 20",
    text: "Критическое попадание: кубики урона удваиваются, а кость вспыхивает золотом.",
    file: "battle/D20.tsx: таймлайн GSAP с yoyo",
  },
  {
    title: "Натуральная 1",
    text: "Провал: промах, даже если сумма больше КД. Дракон смеётся.",
    file: "battle/BattleContext.tsx: useReducer, random только в обработчике",
  },
];

export function Rules() {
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
    { scope: container, dependencies: [reduceMotion], revertOnUpdate: true },
  );

  return (
    <section ref={container} aria-labelledby="rules-title" className="px-5 py-24 sm:px-10 sm:py-32">
      <h2 id="rules-title" data-reveal className="mb-10 font-display text-4xl font-bold sm:text-5xl">
        Правила боя
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {RULES.map((rule) => (
          // GSAP двигает <li>, Motion — <article> внутри: так библиотеки не спорят за один transform.
          <li key={rule.title} data-reveal>
            <motion.article
              className="h-full rounded-xl border border-gold/30 bg-surface bg-[radial-gradient(circle_at_30%_0%,#2a1d12,transparent_70%)] p-6 shadow-inner"
              whileHover={{ y: -6, borderColor: "#d4a24c" }}
              whileTap={{ scale: 0.98 }}
            >
              <h3 className="mb-2 font-display text-2xl font-bold text-gold">{rule.title}</h3>
              <p className="mb-4">{rule.text}</p>
              <p className="text-xs text-muted">{rule.file}</p>
            </motion.article>
          </li>
        ))}
      </ul>
    </section>
  );
}
