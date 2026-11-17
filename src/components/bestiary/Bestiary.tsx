"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, stagger, type Variants } from "motion/react";
import { abilityModifier, formatModifier } from "@/lib/dnd";
import { ABILITIES, MONSTERS } from "./monsters";

// Родитель только задаёт задержку детям; staggerChildren в motion 14 устарел, вместо него stagger().
const list: Variants = { hidden: {}, show: { transition: { delayChildren: stagger(0.06) } } };
const item: Variants = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };

export function Bestiary() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = MONSTERS.find((m) => m.id === selectedId);
  // Кнопки карточек: после закрытия фокус возвращается туда, откуда открыли модалку.
  const cards = useRef<Record<string, HTMLButtonElement | null>>({});

  function close() {
    if (selectedId) cards.current[selectedId]?.focus();
    setSelectedId(null);
  }

  // Escape закрывает модалку; подписка живёт, только пока модалка открыта.
  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      cards.current[selectedId]?.focus();
      setSelectedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  return (
    <>
      <motion.ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" variants={list} initial="hidden" animate="show">
        {MONSTERS.map((m) => (
          // Variants (вход) — на <li>, layoutId — на кнопке: анимации не спорят за один transform.
          <motion.li key={m.id} variants={item}>
            <motion.button
              ref={(el) => {
                cards.current[m.id] = el;
              }}
              type="button"
              layoutId={`card-${m.id}`}
              onClick={() => setSelectedId(m.id)}
              className="w-full rounded-xl border border-gold/30 bg-surface p-6 text-left shadow-inner"
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.97 }}
            >
              <motion.span layoutId={`title-${m.id}`} className="block font-display text-3xl font-bold">
                {m.name}
              </motion.span>
              <span className="block text-sm text-muted">{m.kind}</span>
              <span className="mt-3 block text-sm">
                ПО {m.cr} · КД {m.ac} · HP {m.hp}
              </span>
            </motion.button>
          </motion.li>
        ))}
      </motion.ul>

      <AnimatePresence>
        {selected && (
          <div key={selected.id} className="fixed inset-0 z-30 flex items-center justify-center p-4">
            <motion.div
              className="absolute inset-0 bg-black/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
            />
            {/* Тот же layoutId, что у карточки: Motion «вырастит» карточку в лист характеристик. */}
            <motion.article
              layoutId={`card-${selected.id}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`title-${selected.id}`}
              className="relative max-h-[calc(100svh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-gold/40 bg-surface p-6"
            >
              <motion.h2 id={`title-${selected.id}`} layoutId={`title-${selected.id}`} className="font-display text-4xl font-bold">
                {selected.name}
              </motion.h2>
              <p className="text-muted">{selected.kind}</p>

              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ["КД", selected.ac],
                  ["HP", selected.hp],
                  ["ПО", selected.cr],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-gold/20 py-2">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="font-display text-2xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>

              <table className="mt-4 w-full table-fixed text-center text-sm">
                <thead>
                  <tr className="text-xs text-gold">
                    {ABILITIES.map((a) => (
                      <th key={a} scope="col" className="font-semibold">
                        {a}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {selected.stats.map((score, i) => (
                      <td key={ABILITIES[i]} className="pt-1 tabular-nums">
                        {score}
                        <span className="block text-muted">({formatModifier(abilityModifier(score))})</span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>

              <p className="mt-4">
                <span className="font-semibold text-gold">Особенность:</span> {selected.trait}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {selected.id === "ignis" && (
                  <Link href="/#battle" className="min-h-11 rounded-full bg-gold px-5 py-2.5 font-semibold text-background">
                    Сразиться
                  </Link>
                )}
                <button
                  type="button"
                  onClick={close}
                  autoFocus
                  className="min-h-11 rounded-full border border-gold/50 px-5 py-2.5"
                >
                  Закрыть
                </button>
              </div>
            </motion.article>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
