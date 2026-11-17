"use client";

import { useEffect, useRef } from "react";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { DRAGON_AC, DRAGON_MAX_HP } from "@/lib/dnd";

export function DragonHp({ hp }: { hp: number }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduceMotion = useReducedMotion();
  const prevHp = useRef(hp);

  // Тряска при уроне — императивная анимация, а не setState: правило set-state-in-effect не нарушается.
  useEffect(() => {
    if (hp < prevHp.current && !reduceMotion) {
      animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 });
    }
    prevHp.current = hp;
  }, [hp, reduceMotion, animate, scope]);

  return (
    <div ref={scope} className="mt-4">
      <div className="mb-1 flex justify-between font-display text-lg">
        <span>Игнис · КД {DRAGON_AC}</span>
        <span className="tabular-nums">
          {hp}/{DRAGON_MAX_HP}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full border border-gold/30 bg-black/40">
        {/* scaleX, а не width: transform не вызывает layout. */}
        <motion.div
          className="h-full bg-crimson"
          style={{ originX: 0 }}
          initial={false}
          animate={{ scaleX: hp / DRAGON_MAX_HP }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </div>
      {hp === 0 && <p className="mt-2 font-display text-xl text-gold">Игнис повержен!</p>}
    </div>
  );
}
