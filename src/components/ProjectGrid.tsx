"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const PROJECTS = [
  { id: "nova", title: "Nova Bank", tag: "3D-промо", text: "Интерактивная карта-кристалл на R3F, реагирует на курсор." },
  { id: "tundra", title: "Tundra Outdoor", tag: "Скролл-история", text: "Длинная история о походе: pin-секции и scrub на GSAP." },
  { id: "pulse", title: "Pulse Fest", tag: "Лендинг фестиваля", text: "Афиша с частицами на InstancedMesh и анимированным таймлайном." },
  { id: "atlas", title: "Atlas CRM", tag: "Продукт", text: "Админка с микровзаимодействиями на Motion и плавными переходами." },
];

export function ProjectGrid() {
  const [selectedId, setSelectedId] = useState(PROJECTS[0].id);
  const selected = PROJECTS.find((p) => p.id === selectedId)!;

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {PROJECTS.map((project) => (
          <li key={project.id}>
            <motion.button
              type="button"
              onClick={() => setSelectedId(project.id)}
              aria-pressed={project.id === selectedId}
              className="w-full rounded-2xl border border-white/10 bg-white/5 p-6 text-left aria-pressed:border-accent"
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.97 }}
            >
              <span className="text-xs uppercase tracking-wider text-muted">{project.tag}</span>
              <span className="mt-1 block text-xl font-medium">{project.title}</span>
            </motion.button>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="mt-8 min-h-28">
        {/* mode="wait": сначала старый блок доигрывает exit, потом входит новый. */}
        <AnimatePresence mode="wait">
          <motion.article
            key={selected.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="rounded-2xl bg-accent/15 p-6"
          >
            <h2 className="mb-2 text-2xl font-semibold">{selected.title}</h2>
            <p className="text-muted">{selected.text}</p>
          </motion.article>
        </AnimatePresence>
      </div>
    </>
  );
}
