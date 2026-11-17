# Логово Игниса: d20 против дракона

**Сайт:** https://lilbonner.github.io/D-D-dice/

Демо для собеседования на Next.js (App Router): 3D-дракон со скелетом и анимациями на React Three Fiber, бросок d20 на GSAP и интерфейс боя на Motion.
Правила упрощены по D&D 5e SRD. Модель дракона сгенерирована в Tripo AI и доработана в Blender (см. ниже); цифры на d20 нарисованы в `CanvasTexture`, шрифты `next/font` отдаются со своего origin — в рантайме нет запросов к чужим доменам.

## Запуск

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run build      # статический экспорт в папку out/
```

Деплой на GitHub Pages (`scripts/deploy-pages.mjs`): сборка с `NEXT_PUBLIC_BASE_PATH=/D-D-dice` — сайт живёт в подпапке репозитория, — затем `out/` пушится в ветку `gh-pages`. Файл `.nojekyll` обязателен: иначе Jekyll на Pages выкинет папку `_next/`.

```powershell
npm run deploy
```

## Стек

Next.js 16.4.6, React 19.3, TypeScript, Tailwind 4, three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, gsap 3.15 + @gsap/react 2.1, motion 14.14. Версии в `package.json` точные.

## Что где и как объяснить на собеседовании

Пути ниже — от `src/components/`, если не указано иное.

### 1. Hero: живой дракон (`hero/`)
- **`Hero.tsx`** — сцена через `dynamic(() => import("./HeroScene"), { ssr: false })` и постер на время загрузки.
  *Почему:* WebGL есть только в браузере, а three.js уезжает в отдельный чанк и не мешает LCP. HP дракона берётся из общего контекста боя.
- **`HeroScene.tsx`** — `<Canvas dpr={[1, 2]}>`, `frameloop` `"always"`/`"never"` по `useInView`: вне экрана цикл рендера стоит. Здесь же два ref: точка пасти и «сколько ещё длится выдох» (клик пишет, `useFrame` читает, без ре-рендеров). drei `Float` и `Sparkles`.
- **`Dragon.tsx`** — GLB-модель (Tripo → Blender, см. раздел ниже):
  - `useGLTF(url)` внутри `<Suspense>` (в `HeroScene`), `useGLTF.preload` начинает загрузку сразу при импорте модуля. URL учитывает `basePath` (GitHub Pages). Геометрия сжата meshopt — drei распаковывает её встроенным декодером, без CDN;
  - `useAnimations(animations, ref)` — миксер и клипы по именам из Blender. Одна «базовая» анимация по состоянию: `Idle` → hover `Flap` → клик `Breath` → HP 0 `Defeated`; смена — `fadeOut`/`fadeIn` (crossfade). `Breath` и `Defeated` — `LoopOnce` + `clampWhenFinished`, конец `Breath` ловим событием миксера `finished`;
  - огонь стартует с задержкой, когда голова в `Breath` идёт вперёд; точка пасти — пустышка `Mouth` из модели (`nodes.Mouth`);
  - слежение за курсором **поверх** анимации: миксер уже выставил кости в этом кадре, а мы доворачиваем `Neck2` и `Head` вокруг мировых осей (мировая ось → локальная через обратный мировой кватернион кости). `damp` и `lerp` с `1 - exp(-k·delta)` не зависят от FPS;
  - **баг, который тут был (хорошая история для собеса):** голова иногда начинала крутиться по кругу. Причина — оптимизация `PropertyMixer` в three.js: миксер не перезаписывает свойство, если значение из клипа не изменилось с прошлого кадра. В `Idle` и `Flap` шея неподвижна, поэтому наш доворот ложился поверх прошлого доворота и накапливался. Решение: второй `useFrame` с приоритетом `-1` (выполняется раньше миксера из `useAnimations`, а отрицательный приоритет, в отличие от положительного, не отключает авто-рендер R3F) откатывает кости к позе из анимации, сохранённой до доворота;
  - «накал» чешуи при hover и выдохе: `emissive` материала с `emissiveMap = map` — светится рисунок текстуры, а не плоская заливка (`needsUpdate`, потому что меняется набор карт и шейдер пересобирается);
  - кости, материал и actions лежат в `ref`: правило React Compiler запрещает мутировать значения, которые вернул хук;
  - события R3F по `SkinnedMesh` (Raycaster учитывает скиннинг): hover со `stopPropagation` и `useCursor`, клик — `Breath` и огонь;
  - контекст боя внутри `<Canvas>`: R3F 9 пробрасывает его сам;
  - раскладка по реальным границам модели: в позе скелета она занимает по высоте 0.4…3.4, во взмахе крылья поднимаются до 3.9 — на портретном экране верх держим под шапкой;
  - 1 draw call, ~19k треугольников, текстуры 2K WebP, файл 2 МБ (исходник из Tripo — 17,8 МБ).
- **`FireBreath.tsx`** — `InstancedMesh` на 160 частиц = **один draw call**. Пул частиц, кольцевой индекс, `setMatrixAt` / `setColorAt`. Аддитивное смешивание: «затухание» — это уход цвета в чёрный, отдельная прозрачность не нужна. `getWorldPosition` / `getWorldDirection` переводят точку пасти из локального пространства головы в мировое. `frustumCulled={false}`: bounding sphere считается один раз, улетевшие частицы иначе пропадали бы.

### 2. d20 (`battle/d20Math.ts`, `battle/D20.tsx`)
- `IcosahedronGeometry(1, 0)` — non-indexed, грань `i` = вершины `3i..3i+2`. Для каждой грани считаем нормаль, центр и «верх» цифры.
- Номера как у настоящей кости: противоположные грани в сумме дают 21.
- **Своя UV-развёртка + атлас `CanvasTexture`**: 20 треугольников в одной текстуре 5×4 → один материал, нет z-fighting. `1 − v`, потому что у `CanvasTexture` `flipY = true`. `colorSpace = SRGBColorSpace`, иначе цвета блёклые.
- **Кватернионы** (`faceQuaternion`): `setFromUnitVectors` поворачивает нормаль грани на камеру, `setFromAxisAngle` выравнивает крен, чтобы цифра стояла прямо. `q2.multiply(q1)` = сначала q1, потом q2.
- **Полные обороты — через Euler**: у кватерниона «+2π» — та же ориентация, slerp не стал бы крутить кость. Поэтому твиним `rotation` к `target + 2πk`, предварительно нормализовав текущий угол.
- В dev-режиме модуль сам проверяет математику через `console.assert` (сумма 21, грань смотрит в камеру, цифра стоит прямо).

### 3. GSAP
- **`lib/gsap.ts`** — регистрация плагинов один раз.
- **`Rules.tsx`** — `gsap.from("[data-reveal]", { stagger, scrollTrigger })` в `useGSAP` со `scope`. Cleanup не пишем: `useGSAP` сам вызывает `revert()` при размонтировании. GSAP двигает `<li>`, Motion — `<article>` внутри, чтобы не спорить за один `transform`.
- **`battle/DiceScene.tsx`** — pin + scrub: `.from(camera.position, { z: 10 })`, факел разгорается, кольцо проворачивается. **`from`, а не `to`**: в JSX сцена уже в конечном виде, и при reduced motion (таймлайн не создаётся) она остаётся красивой. `frameloop="demand"` + `onUpdate: invalidate` — кадр рисуется только когда что-то двигается.
- **`battle/D20.tsx`** — таймлайн броска: позиции `"<"` и `"-=0.6"`, `bounce.out`, вспышка крита/провала через `yoyo`, `onComplete` → `settle()` в React. `dependencies: [roll?.id]` и `revertOnUpdate: false`: следующий бросок стартует с текущего положения.

### 4. Motion
- **`battle/RollResult.tsx`** — счётчик на `useMotionValue` + `animate` + `useTransform`: число меняется каждый кадр без ре-рендеров React.
- **`battle/DragonHp.tsx`** — полоса HP через `scaleX` (transform, без layout), тряска при уроне через `useAnimate` (императивно, это не setState в эффекте).
- **`battle/RollLog.tsx`** — `AnimatePresence mode="popLayout"` + `layout`: новая запись въезжает, старые сдвигаются, пятая уходит с exit.
- **`bestiary/Bestiary.tsx`** — variants с `delayChildren: stagger(0.06)` (`staggerChildren` в motion 14 устарел); `layoutId` (shared element): карточка «вырастает» в модалку. Variants на `<li>`, `layoutId` на кнопке — анимации не спорят.
- `whileHover` / `whileTap` на кнопках и карточках; `MotionConfig reducedMotion="user"` и переход страниц в **`app/template.tsx`** (только opacity: `transform` на предке сломал бы pin).

### 5. React-состояние (`battle/BattleContext.tsx`, `lib/dnd.ts`)
- `useReducer` + Context. Reducer чистый (StrictMode вызывает его дважды); защита от двойного броска и в reducer, и `disabled` на кнопке.
- **Случайность только в обработчике клика**: `roll()` вызывает `resolveAttack(rollDie(20))` и отправляет в reducer готовый результат. В рендере нет `Math.random` — иначе ошибка гидрации и правило линтера `purity`.
- Правила (`resolveAttack`, `abilityModifier`) — функции в `lib/dnd.ts`, их легко покрыть тестами.
- Поток броска: клик → `roll()` → `state.pending` → таймлайн `D20` → `onComplete` → `settle()` → HP, лог, счётчик, тряска, поза дракона в hero.

### 6. Next.js и доступность
- `metadata` (title template, OpenGraph) в `app/layout.tsx` и `app/bestiary/page.tsx`; шрифты `Cormorant_SC` и `Alegreya` через `next/font/google` с кириллицей.
- `next.config.ts`: `output: "export"`, `basePath` из `NEXT_PUBLIC_BASE_PATH`. Ссылки только через `<Link>`, он сам подставляет `basePath`.
- prefers-reduced-motion: нет Float, анимаций дракона, слежения и огня (клик — короткий накал чешуи), Sparkles стоят, нет reveal и pin, бросок мгновенный, без тряски и счётчика, layout-анимации отключает `MotionConfig`.
- `aria-live` на результате броска; модалка бестиария — `role="dialog"`, `aria-modal`, фокус на «Закрыть», Escape, возврат фокуса на карточку.
- Адаптив проверен на 375px: 3D масштабируется по `viewport.width`, кость ещё и по высоте экрана в пикселях (интерфейс боя занимает фиксированные пиксели), кнопки не ниже 44px, модалка прокручивается.

## Модель на сайте: Tripo AI → Blender → GLB (`blender/prepare_tripo.py`)
Сетка, текстуры 8K и автоматический риг (55 костей, без анимаций) сгенерированы в Tripo AI. Доработка — скриптами:

```powershell
node blender/meshopt.mjs decode "<путь к tripo>.glb" blender/.cache/tripo_decoded.glb
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --python blender/prepare_tripo.py -- blender/.cache/tripo_decoded.glb blender/.cache/dragon_raw.glb
node blender/meshopt.mjs encode blender/.cache/dragon_raw.glb public/models/dragon.glb
```

- **meshopt:** Blender 5.1 не импортирует `EXT_meshopt_compression`, поэтому сначала распаковка (`@gltf-transform` + `meshoptimizer`), в конце — снова сжатие с квантованием.
- **Масштаб** к высоте 3 единицы и «запекание» трансформа (`transform_apply`): у костей и вершин scale = 1.
- **Имена костей:** Tripo называет их шаблонно (`bone_44`, а `tripo::Tail_0` на деле — кисть передней лапы). Переименованы по положению в скелете (`Neck2`, `Head`, `WingArm.L`…); группы вершин переименовываются вместе с костями.
- **Пустышка `Mouth`** на кончике морды (кость `Snout`) — точка вылета огня.
- **Текстуры 8192 → 2048, WebP:** 17,4 МБ текстур было бы неподъёмно для телефона (и по сети, и в видеопамяти).
- **Кости хвоста:** у рига Tripo хвост целиком висит на кости `Root`. Скрипт строит цепочку `Tail1…6` по самому мешу: вершины хвоста (вес на `Root`, позади таза) → граф по позициям (glTF дублирует вершины на швах UV, и по индексам меш распадается на тысячи кусков) → Дейкстра: кончик — самая далёкая по поверхности точка от основания, затем расстояния от кончика → суставы в центрах «колец» на равных расстояниях. Веса — треугольные функции по той же геодезической координате, у основания часть остаётся на `Root`. Геодезическое расстояние, а не евклидово, — потому что хвост закручен.
- **Анимации** `Idle`, `Flap`, `Breath`, `Defeated` — теми же хелперами, что и у процедурного дракона; хвост — волна с запаздыванием по фазе от сегмента к сегменту. Челюсти у рига Tripo нет, поэтому выдох — это выпад шеей.
- **Лицензия:** на бесплатном тарифе Tripo модели публикуются под CC BY 4.0 — перед публикацией проверить условия своего тарифа и указать авторство.

## Процедурный дракон в Blender: `blender/build_dragon.py`
Первая версия, которую можно показать как «умею и руками»: скрипт собирает модель с нуля, без внешних ассетов (Blender 5.1, около минуты на CPU):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --python blender/build_dragon.py -- --stage full
```

- **High-poly (~650k треугольников):** скелетный граф точек → Skin-модификатор (объём вокруг рёбер) → Subdivision 4 → Displace с Voronoi (чешуя). Отдельно рога, шипы, когти, зубы и перепонки крыльев.
- **Low-poly (~10k треугольников):** тот же граф на Subdivision 1, UV через Smart UV Project.
- **Запекание (Cycles):** normal map и цвет — с high-poly на low-poly (selected to active, cage), AO — с самой low-poly (high-poly скрыт, иначе лучи упирались бы в него). AO домножен на цвет, поэтому в three.js нужна одна цветная текстура.
- **Скелет:** 37 костей (позвоночник, шея, голова, челюсть, хвост, лапы, крылья с пальцами). Веса — по расстоянию до отрезка кости (1/d⁴, три ближайшие); шипы и когти жёстко привязаны к ближайшей кости, чтобы не растягивались. Нижняя челюсть — отдельный кусок, поэтому пасть открывается с настоящим зазором.
- **Анимации (actions):** `Idle`, `Flap`, `Breath` (выдох огня), `Defeated`. Повороты задаются вокруг мировых осей и пересчитываются в локальные (`R⁻¹·q·R`); правая сторона — зеркало левой.
- **Экспорт:** `blender/dragon_procedural.glb` (1,3 МБ: скин, 4 анимации, WebP-текстуры) плюс пустышка `Mouth` на кости `Head`. Те же имена костей и анимаций — его можно подставить в `Dragon.tsx` вместо модели из Tripo.
- Исходник `blender/dragon.blend` и запечённые PNG лежат рядом.

## Чего здесь нет (и что сказать)
- **Draco / KTX2:** выбран meshopt — его декодер встроен в drei. Draco drei по умолчанию тянул бы декодер с CDN (пришлось бы положить его в `public/`). Текстуры в KTX2 (сжатые прямо в видеопамяти) — следующий шаг, если 2K WebP окажется тяжёлым на телефонах.
- **Постпроцессинг (Bloom):** отдельный пакет `@react-three/postprocessing`, не подключал.
- **Shadow maps:** дорого; вместо них `ContactShadows` под костью.
- **drei `Text` / `Environment preset`:** тянут шрифт и HDR из сети. Цифры кости — `CanvasTexture` с системным шрифтом.
- **drei `Html`:** бейдж HP над головой дракона планировался через `<Html>` (отдельный React-root), но в dev-режиме React 19 StrictMode его двойной mount/unmount падает с `removeChild`. Бейдж вынесен в обычный DOM hero.
- **Lottie:** нужен JSON из After Effects; подключается через `lottie-react`.
- **drag / `Reorder`:** демо и так насыщено; `drag` + `dragConstraints` — это два пропа.
- **dispose:** R3F сам вызывает `dispose()` у геометрий, материалов и текстур при размонтировании.
