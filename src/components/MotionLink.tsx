"use client";

import Link from "next/link";
import { motion } from "motion/react";

// next/link с поддержкой whileHover / whileTap.
export const MotionLink = motion.create(Link);
