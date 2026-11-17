import { Hero } from "@/components/hero/Hero";
import { Rules } from "@/components/Rules";
import { Battle } from "@/components/battle/Battle";
import { BattleProvider } from "@/components/battle/BattleContext";
import { MotionLink } from "@/components/MotionLink";

// Страница остаётся серверной: клиентский провайдер просто оборачивает children.
export default function Home() {
  return (
    <BattleProvider>
      <Hero />
      <Rules />
      <Battle />
      <section aria-labelledby="cta-title" className="flex flex-col items-start gap-6 px-5 py-24 sm:px-10">
        <h2 id="cta-title" className="font-display text-4xl font-bold sm:text-5xl">
          Узнай врага в лицо
        </h2>
        <MotionLink
          href="/bestiary"
          className="rounded-full border border-gold/50 px-6 py-3"
          whileHover={{ scale: 1.05, borderColor: "#ff7a2f" }}
          whileTap={{ scale: 0.95 }}
        >
          Открыть бестиарий →
        </MotionLink>
      </section>
      <footer className="px-5 pb-10 text-xs text-muted sm:px-10">
        Игнис — вымышленный дракон, демо-проект. Правила упрощены по D&amp;D 5e SRD. 3D-модель дракона
        сгенерирована в Tripo AI и доработана в Blender.
      </footer>
    </BattleProvider>
  );
}
