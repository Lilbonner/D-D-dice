import type { Metadata } from "next";
import Link from "next/link";
import { Alegreya, Cormorant_SC } from "next/font/google";
import "./globals.css";

// next/font скачивает шрифты при сборке и отдаёт их со своего origin: в рантайме сеть не нужна.
const display = Cormorant_SC({ variable: "--font-cormorant", weight: ["600", "700"], subsets: ["latin", "cyrillic"] });
const sans = Alegreya({ variable: "--font-alegreya", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: { default: "Логово Игниса — d20 против дракона", template: "%s · Логово Игниса" },
  description: "Демо: процедурный 3D-дракон на React Three Fiber, бросок d20 на GSAP и Motion в Next.js",
  openGraph: {
    title: "Логово Игниса",
    description: "Процедурный 3D-дракон, бросок d20 и бестиарий: React Three Fiber, GSAP и Motion в Next.js.",
    type: "website",
    locale: "ru_RU",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${display.variable} ${sans.variable} antialiased`}>
      <body className="min-h-svh">
        <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-10">
          <Link href="/" className="font-display text-xl font-bold tracking-wide">
            Игнис<span className="text-gold">.</span>
          </Link>
          <nav aria-label="Основная навигация" className="flex gap-5 text-sm text-muted">
            <Link href="/" className="transition-colors hover:text-ember">
              Логово
            </Link>
            <Link href="/bestiary" className="transition-colors hover:text-ember">
              Бестиарий
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
