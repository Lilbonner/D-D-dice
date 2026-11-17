import type { Metadata } from "next";
import { Bestiary } from "@/components/bestiary/Bestiary";

export const metadata: Metadata = {
  title: "Бестиарий",
  description: "Существа логова Игниса: карточки раскрываются в листы характеристик по D&D 5e.",
  openGraph: { title: "Бестиарий · Логово Игниса" },
};

export default function BestiaryPage() {
  return (
    <div className="px-5 pb-24 pt-28 sm:px-10">
      <h1 className="mb-3 font-display text-5xl font-bold sm:text-6xl">Бестиарий</h1>
      <p className="mb-10 max-w-md text-muted">Выбери существо — карточка раскроется в лист характеристик.</p>
      <Bestiary />
    </div>
  );
}
