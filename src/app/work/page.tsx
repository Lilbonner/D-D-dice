import type { Metadata } from "next";
import { ProjectGrid } from "@/components/ProjectGrid";

export const metadata: Metadata = {
  title: "Работы",
  description: "Вымышленные проекты студии Orbita: 3D-промо, скролл-истории и интерактив.",
  openGraph: { title: "Работы · Orbita Studio" },
};

export default function WorkPage() {
  return (
    <div className="px-5 pb-24 pt-28 sm:px-10">
      <h1 className="mb-3 text-4xl font-semibold sm:text-5xl">Работы</h1>
      <p className="mb-10 max-w-md text-muted">Выбери проект — описание сменится с анимацией выхода и входа.</p>
      <ProjectGrid />
    </div>
  );
}
