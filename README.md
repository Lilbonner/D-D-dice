# Orbita Studio: демо для собеседования

Лендинг вымышленной студии на Next.js (App Router) с React Three Fiber, GSAP ScrollTrigger и Motion (бывший Framer Motion).
Всё 3D собрано процедурно: внешних моделей, текстур и HDR нет.

## Запуск

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run build      # статический экспорт в папку out/
```

Сборка под GitHub Pages (сайт живёт в подпапке `/<repo>`), в PowerShell:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/base3-demo"; npm run build
```

## Стек

Next.js 16.4.6, React 19.3, TypeScript, Tailwind 4, three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, gsap 3.15 + @gsap/react 2.1, motion 14.14. Версии в `package.json` точные.

## Что где и как объяснить на собеседовании

### 1. Hero со сценой: `src/components/hero/`
- **`Hero.tsx`** подключает сцену через `dynamic(() => import("./HeroScene"), { ssr: false })`.
  *Почему:* WebGL есть только в браузере, на сервере `<Canvas>` рендерить нечего. Отдельный чанк к тому же убирает three.js (несколько сотен КБ) из основного бандла и не портит LCP. Пока чанк грузится, показываем градиент-постер. `dynamic` с `ssr: false` можно вызывать только в клиентском компоненте, поэтому в файле стоит `'use client'`.
- **`HeroScene.tsx`**: `<Canvas dpr={[1, 2]}>`, свет, камера.
  *dpr:* на телефоне с плотностью 3x рендер в 2x даёт в 2,25 раза меньше пикселей, а на глаз разницы почти нет.
  *frameloop:* пока hero виден, стоит `"always"`. Когда он уходит с экрана (`useInView` из motion, внутри IntersectionObserver), ставим `"never"`, и цикл рендера останавливается.
- **`Knot.tsx`** — torus knot на `MeshStandardMaterial` (PBR: roughness/metalness).
  - `useFrame((state, delta) => …)` меняет `mesh.current.rotation` через ref. *Почему не setState:* иначе React перерисовывал бы компонент 60 раз в секунду. Скорость умножается на `delta`, поэтому не зависит от FPS.
  - Параллакс: `state.pointer` (−1..1) и `MathUtils.damp` для плавного догоняния.
  - Hover и click (`onPointerOver` / `onClick`, под капотом Raycaster) меняют state только в момент события. Плавный переход цвета и масштаба считается в `useFrame` через `lerp` с коэффициентом `1 - exp(-k·delta)`, который тоже не зависит от FPS.
  - `useCursor` из drei меняет курсор на pointer при наведении.
  - Внешняя `<group scale={fit}>` уменьшает фигуру на узких экранах (`viewport.width`).

### 2. InstancedMesh: `src/components/hero/Particles.tsx`
- 3000 кубов — это **один** `InstancedMesh` и **один draw call**. 3000 отдельных `<mesh>` дали бы 3000 draw calls, и CPU не успевал бы их отправлять.
- Каждый кадр матрица каждого инстанса собирается через вспомогательный `Object3D` → `setMatrixAt(i, matrix)`, в конце ставится `instanceMatrix.needsUpdate = true`.
- Случайные параметры считаются один раз при загрузке модуля, а не при рендере (рендер должен быть чистым).

### 3. GSAP + ScrollTrigger
- **`src/lib/gsap.ts`** — `gsap.registerPlugin(ScrollTrigger, useGSAP)`, регистрация один раз.
- **`src/components/Approach.tsx`**: `gsap.from("[data-reveal]", { y, autoAlpha, stagger, scrollTrigger })` — заголовок и карточки появляются по очереди.
  *Cleanup:* `useGSAP` работает внутри `gsap.context()` и при размонтировании сам вызывает `revert()`: убирает твины и ScrollTrigger'ы. С обычным `useEffect` пришлось бы писать это руками, иначе триггеры копились бы при переходах между страницами. `scope` ограничивает селектор этой секцией.
  GSAP анимирует `<li>`, а Motion — `<article>` внутри. Так две библиотеки не спорят за один `transform`.
- **`src/components/story/ScrollStory.tsx` + `ScrollScene.tsx`**: pin + scrub, **GSAP анимирует объект three.js**.
  - `gsap.timeline({ scrollTrigger: { pin: true, scrub: 1, end: "+=150%" } })` закрепляет секцию на полторы высоты экрана.
  - `.to(mesh.current.rotation, …)` и `.to(camera.position, { z }, "<")`: GSAP меняет обычные числовые свойства объектов three.js. `"<"` значит «одновременно с предыдущим твином».
  - Здесь `<Canvas frameloop="demand">`: сцена статична, пока не крутишь колесо. Кадр рисуется только по `invalidate()`, который вызывается в `onUpdate` таймлайна. Это экономит батарею.

### 4. Motion (Framer Motion)
- **Микровзаимодействия:** `whileHover` / `whileTap` на карточках (`Approach.tsx`, `ProjectGrid.tsx`) и кнопках (`MotionLink.tsx`, это `motion.create(Link)`).
- **Переход между страницами: `src/app/template.tsx`.** `template` пересоздаётся при каждой навигации (в отличие от `layout`), поэтому `initial → animate` проигрывается на каждой странице.
  *Анимируется только opacity:* `transform` на предке превращает его в containing block для `position: fixed`, и GSAP pin бы сломался.
  *Почему exit делается не здесь:* App Router сразу размонтирует старую страницу, поэтому `AnimatePresence` + `exit` на уровне роута работает только через хаки с внутренним контекстом роутера. В продакшене это решают так или через View Transitions API.
- **`AnimatePresence` с exit: `src/components/ProjectGrid.tsx`.** `mode="wait"` и `key={selected.id}`: при смене проекта старый блок доигрывает `exit`, потом входит новый.

### 5. Производительность и доступность
- Анимируем только `transform` и `opacity`. Они обрабатываются композитором на GPU, без layout и paint (в отличие от `top`, `width`).
- **prefers-reduced-motion:**
  - `MotionConfig reducedMotion="user"` в `template.tsx` отключает transform-анимации Motion;
  - хук `useReducedMotion()` из motion: GSAP-анимации не создаются (`if (reduceMotion) return`), фигура не вращается, частицы стоят, hover меняет цвет мгновенно, pin-секция не закрепляется.
- Остановка рендера: hero через `frameloop="never"` вне экрана, вторая сцена через `frameloop="demand"`.
- `dpr={[1, 2]}` на обоих канвасах.

### 6. Next.js: SEO, адаптив, экспорт
- `metadata` в `src/app/layout.tsx` (title template, description, OpenGraph) и своя `metadata` в `src/app/work/page.tsx`.
- Семантика: `header`/`nav`/`main`/`section` с `aria-labelledby`/`footer`, один `h1` на страницу, кнопки — это `<button>`, ссылки — `<Link>`.
- Адаптив проверен на ширине 375px (`h-svh`, адаптивные размеры шрифтов, масштаб 3D по `viewport.width`).
- `next.config.ts`: `output: "export"`, `basePath` из `NEXT_PUBLIC_BASE_PATH`, `images.unoptimized` (на статике нет сервера оптимизации картинок). `<Link>` сам подставляет `basePath`.

## Чего здесь нет (и что сказать)
- **glTF-модели:** их грузят через `useGLTF` из drei внутри `<Suspense>`, сжимают Draco/Meshopt, текстуры переводят в KTX2. В демо модели не используются: геометрия процедурная.
- **Lottie** не подключал, потому что для него нужен JSON из After Effects (Bodymovin). Подключается через `lottie-react`: `<Lottie animationData={json} loop />`.
- **dispose:** R3F сам вызывает `dispose()` у геометрий и материалов при размонтировании. В чистом three.js это делается руками.
