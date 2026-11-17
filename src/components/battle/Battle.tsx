"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ATTACK_BONUS, DRAGON_AC } from "@/lib/dnd";
import { useBattle } from "./BattleContext";
import { DragonHp } from "./DragonHp";
import { RollResult } from "./RollResult";
import { RollLog } from "./RollLog";

// three.js — отдельным чанком и только в браузере.
const DiceScene = dynamic(() => import("./DiceScene"), { ssr: false });

export function Battle() {
  const section = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const { state, roll, settle, reset } = useBattle();
  const defeated = state.hp <= 0;

  return (
    <section
      id="battle"
      ref={section}
      aria-labelledby="battle-title"
      className="relative h-svh overflow-hidden bg-[radial-gradient(ellipse_at_50%_55%,#2a1308,transparent_70%)]"
    >
      <DiceScene
        trigger={section}
        reduceMotion={reduceMotion}
        roll={state.pending}
        onSettled={settle}
        onRequestRoll={roll}
      />

      {/* Оверлей пропускает мышь к канвасу (клик по кости), кликабельна только кнопка. */}
      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-md flex-col justify-between px-5 pb-5 pt-16 sm:pb-8 sm:pt-20">
        <div>
          <h2 id="battle-title" className="font-display text-4xl font-bold sm:text-5xl">
            Брось d20
          </h2>
          <p className="text-sm text-muted">
            d20 + {ATTACK_BONUS} против КД {DRAGON_AC} · 20 — крит, 1 — провал
          </p>
          <DragonHp hp={state.hp} />
        </div>

        <div className="flex flex-col items-center gap-3">
          <RollResult last={state.log[0]} rolling={state.pending !== null} />
          <motion.button
            type="button"
            onClick={defeated ? reset : roll}
            disabled={state.pending !== null}
            className="pointer-events-auto min-h-11 rounded-full bg-gold px-6 py-3 font-semibold text-background disabled:opacity-50"
            whileHover={{ scale: 1.05, backgroundColor: "#ff7a2f" }}
            whileTap={{ scale: 0.95 }}
          >
            {defeated ? "Новый бой" : `Атаковать (d20 + ${ATTACK_BONUS})`}
          </motion.button>
          <RollLog log={state.log} />
        </div>
      </div>
    </section>
  );
}
