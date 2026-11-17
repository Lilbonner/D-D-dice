import type { NextConfig } from "next";

// Для GitHub Pages сайт живёт в подпапке: /<repo>. Локально переменная пустая.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Статический экспорт: `npm run build` кладёт готовый HTML/JS/CSS в папку out/.
  output: "export",
  basePath,
  // На статике нет сервера, который оптимизирует картинки для next/image.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
