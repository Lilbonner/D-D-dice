import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Orbita Studio — 3D и моушн для веба", template: "%s · Orbita Studio" },
  description: "Демо вымышленной студии: React Three Fiber, GSAP ScrollTrigger и Motion на Next.js.",
  openGraph: {
    title: "Orbita Studio",
    description: "3D-сцены, скролл-анимации и микровзаимодействия на Next.js.",
    type: "website",
    locale: "ru_RU",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-svh">
        <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-10">
          <Link href="/" className="font-semibold tracking-tight">
            Orbita<span className="text-accent">.</span>
          </Link>
          <nav aria-label="Основная навигация" className="flex gap-5 text-sm text-muted">
            <Link href="/" className="transition-colors hover:text-foreground">
              Главная
            </Link>
            <Link href="/work" className="transition-colors hover:text-foreground">
              Работы
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
