import { Hero } from "@/components/hero/Hero";
import { Approach } from "@/components/Approach";
import { ScrollStory } from "@/components/story/ScrollStory";
import { MotionLink } from "@/components/MotionLink";

export default function Home() {
  return (
    <>
      <Hero />
      <Approach />
      <ScrollStory />
      <section aria-labelledby="cta-title" className="flex flex-col items-start gap-6 px-5 py-24 sm:px-10">
        <h2 id="cta-title" className="text-3xl font-semibold sm:text-4xl">
          Есть идея? Сделаем её живой.
        </h2>
        <MotionLink
          href="/work"
          className="rounded-full border border-white/20 px-6 py-3 text-sm"
          whileHover={{ scale: 1.05, backgroundColor: "rgba(255, 255, 255, 0.08)" }}
          whileTap={{ scale: 0.95 }}
        >
          Наши работы →
        </MotionLink>
      </section>
      <footer className="px-5 pb-10 text-xs text-muted sm:px-10">Orbita Studio — вымышленная студия, демо-проект.</footer>
    </>
  );
}
