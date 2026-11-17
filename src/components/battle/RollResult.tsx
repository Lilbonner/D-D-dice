"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ATTACK_BONUS, DAMAGE_BONUS, DRAGON_AC, outcomeLabel } from "@/lib/dnd";
import type { LogEntry } from "./BattleContext";

export function RollResult({ last, rolling }: { last: LogEntry | undefined; rolling: boolean }) {
  const reduceMotion = useReducedMotion();
  // Счётчик живёт в motion value: число меняется каждый кадр, а React не перерисовывается.
  const mv = useMotionValue(0);
  const shown = useTransform(mv, (v) => Math.round(v));

  useEffect(() => {
    const total = last?.total ?? 0;
    // MotionConfig не влияет на standalone animate(), поэтому reduced motion проверяем сами.
    if (reduceMotion) {
      mv.set(total);
      return;
    }
    const controls = animate(mv, total, { duration: 0.6 });
    return () => controls.stop();
  }, [last, reduceMotion, mv]);

  return (
    <div aria-live="polite" className="text-center">
      <div className="flex items-baseline justify-center gap-3">
        {/* Пока бросков не было — прочерк вместо нуля. */}
        <motion.span className="font-display text-6xl font-bold tabular-nums sm:text-7xl">{last ? shown : "—"}</motion.span>
        {last && (
          <span className={`font-display text-2xl ${last.crit ? "text-gold" : last.fumble ? "text-crimson" : ""}`}>
            {outcomeLabel(last)}
          </span>
        )}
      </div>
      <p className="min-h-5 text-sm text-muted">
        {rolling
          ? "Кость катится…"
          : last &&
            `d20: ${last.d20} + ${ATTACK_BONUS} = ${last.total} против КД ${DRAGON_AC} → ${outcomeLabel(last)}` +
              (last.hit ? `, урон ${[...last.damageRolls, DAMAGE_BONUS].join(" + ")} = ${last.damage}` : "")}
      </p>
    </div>
  );
}
