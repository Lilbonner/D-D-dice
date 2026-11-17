"use client";

import { MotionConfig, motion } from "motion/react";

// template.tsx, в отличие от layout.tsx, пересоздаётся при каждой навигации,
// поэтому initial → animate проигрывается на каждой странице.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    // reducedMotion="user": при prefers-reduced-motion Motion отключает transform-анимации.
    <MotionConfig reducedMotion="user">
      {/* Только opacity: transform на предке сломал бы GSAP pin (position: fixed). */}
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {children}
      </motion.main>
    </MotionConfig>
  );
}
