"use client";

import { AnimatePresence, motion } from "motion/react";
import { outcomeLabel } from "@/lib/dnd";
import type { LogEntry } from "./BattleContext";

// Реплика выбирается по id, а не случайно: в рендере не должно быть Math.random.
const QUIPS = [
  "Игнис фыркает дымом.",
  "Чешуя звенит, как щит.",
  "Дракон бьёт хвостом по камням.",
  "Где-то в глубине звякнуло золото.",
  "Игнис щурит янтарные глаза.",
];

export function RollLog({ log }: { log: LogEntry[] }) {
  return (
    <ul className="w-full space-y-1 text-xs sm:text-sm">
      {/* popLayout: уходящая запись сразу выпадает из потока, остальные плавно сдвигаются (layout). */}
      <AnimatePresence initial={false} mode="popLayout">
        {log.map((entry) => (
          <motion.li
            key={entry.id}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex gap-2 rounded-md border border-gold/15 bg-surface/80 px-3 py-0.5"
          >
            <span className="shrink-0 font-semibold tabular-nums">
              {entry.d20} · {outcomeLabel(entry)}
              {entry.hit && `, урон ${entry.damage}`}
            </span>
            <span className="truncate text-muted">{QUIPS[entry.id % QUIPS.length]}</span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
