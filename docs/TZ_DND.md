# ТЗ: переработка демо в тематику Dungeons & Dragons («Логово Игниса»)

Исполнитель: агент-разработчик. Код пишется по этому документу; всё, что здесь не оговорено, делать максимально просто.
Цель демо не меняется: на собеседовании автор должен объяснить каждую строку. Поэтому код короткий, идиоматичный, без абстракций «на вырост».

## 0. Жёсткие ограничения (проверяются при приёмке)

1. **Никаких внешних ассетов в рантайме**: ни glTF/GLB, ни текстур/картинок, ни HDR, ни шрифтов со сторонних доменов. Во вкладке Network после загрузки должны быть только запросы к своему origin.
   - Дракон — процедурно из примитивов three.js, сгруппированных в `<group>`.
   - Цифры на d20 — процедурно через `CanvasTexture` (см. §3.3).
   - **Запрещено**: drei `<Text>` / `<Text3D>` (Text по умолчанию тянет шрифт из сети), drei `<Environment preset>` (качает HDR с CDN), `useGLTF`, `useTexture` с URL.
   - Разрешено: `next/font/google` (шрифты скачиваются при сборке и отдаются со своего origin). Для сборки нужен интернет — это уже так из-за Geist.
2. **Новые npm-пакеты не добавлять.** Всё ниже делается на текущем стеке: Next 16.4.6, React 19.3, three 0.187, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, gsap 3.15.1 + @gsap/react 2.1.2, motion 14.14.0. lottie-react не подключаем, @react-three/postprocessing тоже.
3. `npm run build` (static export, без ошибок типов) и `npm run lint` (0 ошибок, 0 предупреждений) — зелёные после каждого шага §7.
   - Линтер включает правила React Compiler из `eslint-plugin-react-hooks` 7.1: `purity` (никаких `Math.random`/`Date.now` в рендере), `refs` (не читать `ref.current` в рендере), `immutability`, `set-state-in-effect` (не вызывать setState синхронно в теле эффекта), `globals`.
4. Комментарии в коде — короткие, на русском, объясняют «почему», а не «что».
5. Сохранить уже показанные механики: `dynamic(..., { ssr: false })` + постер, `useFrame` через ref и `delta`, `InstancedMesh`, `useGSAP` с автоматическим cleanup, pin + scrub, `frameloop` `"never"`/`"demand"`, `dpr={[1, 2]}`, prefers-reduced-motion, переход в `template.tsx` (только opacity), `metadata`, адаптив 375px, static export с `basePath`.
6. API пакетов сверены с типами в node_modules (см. §5). Если API не находится — не выдумывать, а упростить.

## 1. Концепция и дизайн

**Идея.** Сайт — «логово» молодого красного дракона Игниса. В hero дракон живой: следит за курсором, машет крыльями, по клику дышит огнём. Ниже игрок бросает d20, атакуя Игниса по правилам D&D 5e (упрощённо): попадание отнимает HP, на 20 — крит, на 1 — провал. HP общий для всей страницы: в hero у дракона висит полоска HP, а при HP 0 он «повержен». Вторая страница — «Бестиарий».

**Палитра** (токены в `src/app/globals.css`, блок `@theme inline`; старые `accent`/`coral` удалить):

| Токен | Значение | Где |
|---|---|---|
| `--color-background` | `#0f0b08` | фон (тёплый почти-чёрный) |
| `--color-surface` | `#1c140e` | карточки, панели |
| `--color-foreground` | `#efe3c8` | основной текст (пергамент) |
| `--color-muted` | `#a8977a` | второстепенный текст |
| `--color-gold` | `#d4a24c` | акценты, рамки, крит |
| `--color-crimson` | `#b3261e` | HP, провал, дракон |
| `--color-ember` | `#ff7a2f` | огонь, hover |

Фон hero и постер — `radial-gradient` от `#3a1408` к прозрачному. «Пергамент» карточек — CSS: `bg-surface`, рамка `border-gold/30`, лёгкий `radial-gradient` и `shadow-inner`. Картинок нет.

**Шрифты** (`next/font/google`, `subsets: ["latin", "cyrillic"]`, проверено по `font-data.json` в next):
- `Cormorant_SC` (weight `["600", "700"]`) → `--font-display`: заголовки, числа результата, имя дракона.
- `Alegreya` (variable) → `--font-sans`: основной текст.
- Geist и Geist_Mono удалить.

**Руны.** Не использовать символы Unicode Runic (ᚠ ᚱ …): их нет в выбранных шрифтах, на iOS/Android будут квадраты. Декор делаем CSS-линиями/градиентами, а в 3D — кольцом из примитивов (§3.4).

**Тон текста.** Как у мастера подземелий: коротко, на «ты», немного театрально, но с подсказкой, что делать. Пример: «Наведи курсор — Игнис следит за тобой. Кликни — и он дохнёт огнём». Технические пояснения для интервьюера (draw call, scrub) оставить одной короткой строкой там, где они уже были.

**Шапка** (`layout.tsx`): лого «Игнис» (`font-display`, точка золотом), навигация «Логово» (`/`) и «Бестиарий» (`/bestiary`).
**Metadata**: `title: { default: "Логово Игниса — d20 против дракона", template: "%s · Логово Игниса" }`, description: «Демо: процедурный 3D-дракон на React Three Fiber, бросок d20 на GSAP и Motion в Next.js», OpenGraph с тем же смыслом, `locale: "ru_RU"`.

## 2. Структура страниц

### `/` — главная (`src/app/page.tsx`, серверный компонент)
Всё содержимое обёрнуто в `<BattleProvider>` (клиентский провайдер с children, сам page остаётся серверным):
1. **Hero** `#hero`, `h-svh`: 3D-дракон + `<h1>` «Разбуди дракона», подсказка, кнопка-ссылка «Бросить d20» → `#battle`.
2. **Rules** «Правила боя»: три карточки (бывший `Approach`).
3. **Battle** `#battle`, `h-svh`, pinned: d20, полоска HP, результат, кнопка атаки, лог бросков.
4. **CTA**: «Узнай врага в лицо» → ссылка «Открыть бестиарий» (`/bestiary`).
5. Footer: «Игнис — вымышленный дракон, демо-проект. Правила упрощены по D&D 5e SRD».

### `/bestiary` — «Бестиарий» (заменяет `/work`)
`<h1>` «Бестиарий», подзаголовок «Выбери существо — карточка раскроется в лист характеристик», сетка из 6 карточек, по клику — модальное окно со статблоком (shared element).

## 3. Фичи

### 3.1. Правила и состояние боя

**Файлы:** `src/lib/dnd.ts` (чистые функции и константы), `src/components/battle/BattleContext.tsx` (`"use client"`, `BattleProvider` + хук `useBattle`).

**`dnd.ts`:**
- Константы: `ATTACK_BONUS = 7`, `DRAGON_AC = 17`, `DRAGON_MAX_HP = 40`, урон `2d6 + 4` (`DAMAGE_DICE = 2`, `DAMAGE_BONUS = 4`).
- `rollDie(sides)` = `1 + Math.floor(Math.random() * sides)`.
- `resolveAttack(d20: number): Attack`, где `Attack = { d20, total, hit, crit, fumble, damage, damageRolls: number[] }`:
  - `crit = d20 === 20`, `fumble = d20 === 1`, `total = d20 + ATTACK_BONUS`;
  - `hit = crit || (!fumble && total >= DRAGON_AC)` (натуральная 1 промахивается всегда, 20 попадает всегда);
  - при попадании бросаем `crit ? 4 : 2` кубика d6 (крит удваивает кубики, но не бонус), `damage = сумма + DAMAGE_BONUS`; при промахе `damage = 0`, `damageRolls = []`.
- `abilityModifier(score)` = `Math.floor((score - 10) / 2)` (для бестиария) и `formatModifier(n)` → `"+3"` / `"−1"`.
- Баланс: попадание при d20 ≥ 10 (55%), средний урон ≈ 11, то есть дракон падает примерно за 6–7 бросков.

**`BattleContext.tsx`**: `useReducer`.
- `State = { hp: number; pending: LogEntry | null; log: LogEntry[]; nextId: number }`, где `LogEntry = Attack & { id: number }`.
- Действия:
  - `{ type: "roll", attack }`: игнорировать, если `pending` уже есть или `hp <= 0`; иначе `pending = { ...attack, id: nextId }`, `nextId + 1`.
  - `{ type: "settle" }`: `hp = Math.max(0, hp - pending.damage)`, `log = [pending, ...log].slice(0, 4)`, `pending = null`.
  - `{ type: "reset" }`: начальное состояние.
- **Случайность только в обработчике события**: `Math.random` вызывается в `onClick` (через `resolveAttack(rollDie(20))`), а в reducer передаётся готовый результат. Reducer чистый (StrictMode вызывает его дважды), в рендере случайности нет (иначе ошибка гидрации и линтера `purity`).
- `useBattle()` возвращает `{ state, roll(), settle(), reset() }`; `roll()` — это и есть обработчик, в котором бросается кость.

**Приёмка:** reducer без побочных эффектов; повторный клик во время броска ничего не делает; HP не уходит ниже 0; лог не длиннее 4 записей; при переходе на `/bestiary` и обратно бой начинается заново (template пересоздаёт дерево; это ожидаемо).

### 3.2. Hero: процедурный дракон

**Файлы:** `src/components/hero/Hero.tsx` (обновить), `HeroScene.tsx` (обновить), `Dragon.tsx` (новый, вместо `Knot.tsx`), `FireBreath.tsx` (новый, вместо `Particles.tsx`).

**Hero.tsx**: без изменений по механике (`dynamic` + `ssr: false` + `Poster`, `useInView` → `active`, `useReducedMotion() ?? false`). Обновить тексты, градиент постера и CTA: `MotionLink href="#battle"` «Бросить d20».

**HeroScene.tsx**: `<Canvas dpr={[1, 2]} frameloop={active ? "always" : "never"} camera={{ position: [0, 0.6, 7], fov: 40 }}>`. Здесь создаются два ref и передаются детям:
- `mouth = useRef<THREE.Object3D>(null!)` — точка пасти (Dragon вешает его на голову, FireBreath читает мировую позицию);
- `fire = useRef(0)` — сколько секунд ещё длится выдох (клик пишет, useFrame читает, без ре-рендеров).
Свет: `ambientLight` 0.25; тёплый `pointLight` снизу-спереди (`#ff7a2f`, «отсвет огня»); холодный `directionalLight` сзади-сверху (`#6b7cff`, контровой). Состав сцены:
```
<Float enabled={!reduceMotion} speed={1.5} rotationIntensity={0.1} floatIntensity={0.4}>
  <Dragon … />
</Float>
{!reduceMotion && <FireBreath mouth={mouth} fire={fire} />}
<Sparkles count={60} scale={[9, 5, 4]} size={3} speed={reduceMotion ? 0 : 0.3} color="#ffb347" />
```
Проверено по типам drei 10.7.9: `Float` (`enabled`, `speed`, `rotationIntensity`, `floatIntensity`), `Sparkles` (`count`, `scale`, `size`, `speed`, `color`), `Html`, `useCursor(hovered)`.

**Dragon.tsx**: вся модель — `<group>` из примитивов, `meshStandardMaterial` с `flatShading` и малым числом сегментов. Получается стилизованный low-poly, поэтому «собран из примитивов» выглядит как стиль, а не как недостаток. Дракон сидит лицом к камере. Иерархия (размеры подобрать по месту):
- `root` (внешняя `<group scale={fit}>`, `fit = Math.min(1, viewport.width / 7)`, как в Knot).
  - Туловище: `latheGeometry` по профилю из ~7 `Vector2` (грушевидное), 10 сегментов. Цвет `#8e1d14`, roughness 0.7.
  - Брюхо: сплюснутая `sphereGeometry` спереди, цвет `#c8913a`.
  - Лапы: 2 передние `capsuleGeometry` (сигнатура в 0.187: `radius, height, capSegments, radialSegments, heightSegments`), 2 задние — сплюснутые сферы.
  - Хвост: `tubeGeometry` по `CatmullRomCurve3` (точки — модульная константа), обвивает основание спереди; кончик — `coneGeometry`.
  - `wingL` / `wingR`: группы-шарниры на плечах. Внутри мембрана из `shapeGeometry` (`THREE.Shape`: 6–7 точек с «фестонами» по нижнему краю), `side={THREE.DoubleSide}`, цвет `#5a0f0b`; 2–3 «пальца» из тонких `cylinderGeometry`. Левое крыло — то же, со `scale-x={-1}`.
  - `neck` (группа) → шея (`capsuleGeometry`, наклон вперёд) → `head` (группа): череп (`capsuleGeometry`, повёрнутая вдоль +Z), морда (`coneGeometry`), `jaw` (группа + `boxGeometry`, шарнир сзади), 2 рога (`coneGeometry`, цвет кости `#e8dcc0`), 2 глаза (`sphereGeometry`, `emissive="#ffb000"`), `<object3D ref={mouth} position={[0, -0.05, 0.6]} />`.
  - Над головой: `<Html position={[0, 2.3, 0]} center pointerEvents="none">` с бейджем «Игнис · HP 32/40» и тонкой полоской (DOM, `scaleX`).
- Поведение в `useFrame((state, delta) => …)`, только через ref:
  - **Слежение за курсором**: цель `yaw = pointer.x * 0.7`, `pitch = -pointer.y * 0.35`. `head.rotation` догоняет цель через `MathUtils.damp(…, 4, delta)`, `neck.rotation` — 40% цели. Так поворот получается естественным, «от шеи».
  - **Крылья**: `wing.rotation.z = ±(0.25 + sin(t * 2) * 0.25)`, `t` копится из `delta` в ref. Во время выдоха частота ×2.
  - **Дыхание**: `root` по Y `1 + sin(t * 1.5) * 0.015`.
  - **Пасть**: `jaw.rotation.x` → 0.5 при `fire.current > 0`, иначе 0 (damp).
  - **Hover** (`onPointerOver` на корневой группе с `e.stopPropagation()`, `onPointerOut`): state `hovered` меняется только в событии; `emissiveIntensity` глаз плавно идёт 1.5 → 4 (`lerp` с `1 - exp(-8·delta)`, как в Knot); `useCursor(hovered && !defeated)`.
  - **Click**: `if (!defeated) fire.current = 1.2`.
  - **Реакция на бой**: `const { state } = useBattle()` (контекст пробрасывается в `<Canvas>`: R3F 9 делает это сам через `useBridge`). `defeated = state.hp <= 0`: глаза гаснут (`emissiveIntensity` → 0), голова опускается (`pitch` → 0.6), крылья сложены (амплитуда 0), клик игнорируется, бейдж показывает «Игнис повержен».
  - **Внимание**: `<Html>` рендерит детей в **отдельный React-root** (`createRoot` в drei), контекста там нет. `hp` читается в `Dragon` и передаётся в бейдж пропсом.
- **Reduced motion**: нет Float, крыльев, дыхания и слежения; hover меняет свечение глаз сразу (t = 1); клик даёт вспышку глаз вместо огня (FireBreath не монтируется).

**FireBreath.tsx** — главная демонстрация `InstancedMesh` (заменяет 3000 кубов):
- `COUNT = 160`, `<instancedMesh args={[undefined, undefined, COUNT]} frustumCulled={false}>` + `icosahedronGeometry args={[1, 0]}` + `meshBasicMaterial` с `blending={THREE.AdditiveBlending}`, `depthWrite={false}`, `toneMapped={false}`.
- Пул частиц — модульная константа (как `PARTICLES` сейчас): `{ position: Vector3, velocity: Vector3, age, life }`; кольцевой индекс `next` для новых частиц в `useRef`.
- `useFrame`: пока `fire.current > 0`, уменьшаем его на `delta` и рождаем `Math.ceil(180 * delta)` частиц. Позиция — `mouth.current.getWorldPosition()`, направление — `getWorldDirection()` × (3..4) + случайный разброс ±0.4, `life` 0.6..0.9 с. `Math.random` здесь допустим: это колбэк кадра, а не рендер.
- Каждая живая частица: `velocity.y += 0.8 * delta` (огонь поднимается), `position += velocity * delta`, масштаб `0.08 → 0.35` по `age / life`. Цвет через `setColorAt`: `#fff3b0 → #ff6a00 → #000000`. **Затухание — уход в чёрный**: при аддитивном смешивании чёрный цвет невидим, поэтому отдельная прозрачность на инстанс не нужна. Мёртвые частицы — `scale 0`.
- В конце кадра `instanceMatrix.needsUpdate = true`, `instanceColor.needsUpdate = true`. Если живых частиц нет и `fire.current <= 0` — ранний `return` (не гоняем 160 матриц впустую).

**Приёмка hero:** голова плавно следит за курсором при любом FPS; hover меняет курсор и свечение глаз; клик даёт ~1 с огня из пасти, частицы летят по направлению головы и тают; огонь — 1 draw call (проверить `renderer.info.render.calls` или Spector); вне экрана рендер стоит; при HP 0 дракон в позе «повержен»; на 375px дракон целиком в кадре и не перекрыт h1; при reduced motion сцена статична.

### 3.3. d20: геометрия, цифры, математика броска

**Файлы:** `src/components/battle/d20Math.ts` (чистая математика, без React), `src/components/battle/D20.tsx`.

**Геометрия.** `new THREE.IcosahedronGeometry(1, 0)` — **non-indexed**: атрибут `position` из 60 вершин, грань `i` — вершины `3i, 3i+1, 3i+2`. При `detail = 0` three сам считает плоские нормали. В `d20Math.ts` на уровне модуля один раз (это только JS-массивы, без GPU) строим `FACES: { normal, center, up }[]`:
- `a, b, c` = `fromBufferAttribute(position, 3i + k)`;
- `center = (a + b + c) / 3`;
- `normal = (b − a) × (c − a)`, нормализовать (у правильного тела, центрированного в нуле, это то же, что `center.normalize()`; можно проверить `assert`-ом в dev);
- `up = (a − center).normalize()` — «верх» цифры смотрит на вершину `a`.

**Номера граней.** Как на настоящем d20: противоположные грани в сумме дают 21. Алгоритм в модуле: для каждой грани `i` находим `j` с `dot(normal_i, normal_j) ≈ −1`. Идём по граням по порядку и даём свободной грани следующее число `k` (1..10), а её противоположной — `21 − k`. Результат — `FACE_NUMBERS: number[20]` и обратная карта `FACE_BY_NUMBER`.

**Цифры — одна текстура-атлас (а не 20 плоскостей).** Так нет z-fighting (цифра — часть грани), один материал и один draw call.
- Canvas `1280×1024` = сетка 5×4 ячеек по 256px; грань `i` → ячейка `col = i % 5`, `row = floor(i / 5)`.
- В ячейке — равносторонний треугольник в нормированных координатах ячейки (y вниз): `A = (0.5, 0.1)`, `B = (0.07, 0.85)`, `C = (0.93, 0.85)`. Заливка `#2a1410`, золотая обводка у края, цифра `FACE_NUMBERS[i]` по центроиду `(A + B + C) / 3`: `ctx.font = "bold 92px Georgia, serif"` (системный шрифт, без сети), `textAlign = "center"`, `textBaseline = "middle"`, цвет `#d4a24c`. Под 6 и 9 — короткое подчёркивание, как на настоящих костях.
- UV для вершин `a, b, c` грани `i` = точки `A, B, C` ячейки: `u = (col + x) / 5`, `v = 1 − (row + y) / 4`. `1 −` нужен, потому что `CanvasTexture` по умолчанию `flipY = true`: верх canvas соответствует `v = 1`. Массив `UVS: Float32Array(120)` — модульная константа.
- **Проверка зеркальности**: вершины грани в three идут против часовой стрелки при взгляде снаружи, `A → B → C` в UV (y вверх) — тоже против часовой, поэтому цифры не зеркальные. Если цифры всё же зеркальные — поменять местами `B` и `C`.
- В `D20.tsx`: `<icosahedronGeometry args={[R, 0]}><bufferAttribute attach="attributes-uv" args={[UVS, 2]} /></icosahedronGeometry>` (геометрия — JSX-ребёнок, R3F сам вызовет `dispose`). Canvas рисуется в `useMemo(drawFaceAtlas, [])` (компонент грузится только на клиенте), затем `<meshStandardMaterial roughness={0.35} metalness={0.3} emissive="#000"><canvasTexture attach="map" args={[canvas]} colorSpace={THREE.SRGBColorSpace} anisotropy={4} /></meshStandardMaterial>`. Без `SRGBColorSpace` цвета будут выцветшими.

**Как повернуть кость, чтобы выпавшая грань смотрела в камеру** (`faceQuaternion(face, toCamera, cameraUp): THREE.Quaternion` в `d20Math.ts`):
1. `toCamera = (camera.position − dieWorldPosition).normalize()`. Родитель меша кости не вращается (только сдвиг), поэтому направление в его локальном пространстве совпадает с мировым. Если когда-нибудь появится вращение родителя — перевести через обратный мировой кватернион родителя.
2. `q1 = new Quaternion().setFromUnitVectors(face.normal, toCamera)` — кратчайший поворот нормали грани на камеру. Случай противоположных векторов three обрабатывает сам.
3. Выравниваем «крен», чтобы цифра стояла прямо: `up1 = face.up.clone().applyQuaternion(q1)`; `target = cameraUp − toCamera · dot(cameraUp, toCamera)`, нормализовать (вектор «вверх» камеры, спроецированный на плоскость грани); `angle = atan2(dot(cross(up1, target), toCamera), dot(up1, target))`; `q2 = setFromAxisAngle(toCamera, angle)`.
4. Итог `q2.multiply(q1)`: в three `a.multiply(b)` = `a·b`, то есть сначала применяется `q1`, потом `q2`.

**Анимация броска (GSAP, в `D20.tsx`)**. Пропсы: `roll: { id, d20, crit, fumble } | null`, `reduceMotion`, `onSettled()`, `onRequestRoll()`.
- `useGSAP(() => { if (!roll) return; … }, { dependencies: [roll?.id] })`. `revertOnUpdate` оставить по умолчанию (`false`), иначе при следующем броске кость отскочит в старое положение. Все твины откатятся при размонтировании.
- Нормализуем текущий поворот: `rotation.x %= 2π` и т. д. Поворот на угол + 2πk — тот же поворот, а значения не растут бесконечно.
- `target = new Euler().setFromQuaternion(faceQuaternion(FACES[FACE_BY_NUMBER[roll.d20]], …))`.
- **Полные обороты — через Euler, а не через кватернион**: у кватерниона «+2π» — та же ориентация, и slerp пойдёт кратчайшим путём без вращения. Поэтому твиним `rotation` к `{ x: target.x + 4π, y: target.y + 2π, z: target.z }`: конечная ориентация точная, а по пути кость кувыркается.
- Таймлайн: `gsap.timeline({ onUpdate: invalidate, onComplete: onSettled })`:
  `.to(mesh.position, { y: 1.2, duration: 0.35, ease: "power2.out" })`
  `.to(mesh.rotation, { …target с оборотами, duration: 1.3, ease: "power3.out" }, "<")`
  `.to(mesh.position, { y: 0, duration: 0.6, ease: "bounce.out" }, "-=0.6")`
  Если `crit` или `fumble`: перед твином задать `material.emissive.set(crit ? gold : crimson)`, затем `.to(material, { emissiveIntensity: 1.2, duration: 0.15, yoyo: true, repeat: 1 })`.
- `onUpdate: invalidate` обязателен: канвас в режиме `"demand"`, без этого кадры не рисуются.
- При монтировании (`useLayoutEffect`) кость повёрнута гранью «20» к камере.
- Клик по мешу (`onClick` → `onRequestRoll`, `useCursor(hovered)`) делает то же, что кнопка. Кнопка остаётся основным и доступным способом.
- **Reduced motion**: без подъёма, оборотов и отскока: `rotation.copy(target)`, `invalidate()`, `onSettled()`. Можно через `gsap.set` и пустой таймлайн с тем же `onComplete`.

**Приёмка d20:** на всех 20 гранях читаемые, не зеркальные цифры, сумма противоположных = 21. Dev-проверка в консоли: для каждого `n` из 1..20 `FACES[FACE_BY_NUMBER[n]].normal`, повёрнутая `faceQuaternion`, даёт `dot` с `toCamera` > 0.999, а `up` — с вектором вверх > 0.999. После броска выпавшая цифра смотрит в камеру и стоит прямо, совпадает с числом в UI. Нет z-fighting и мерцания. Повторный бросок стартует из текущего положения без скачка.

### 3.4. Секция боя (pin + scrub + UI)

**Файлы:** `src/components/battle/Battle.tsx` (вместо `ScrollStory.tsx`), `DiceScene.tsx` (вместо `ScrollScene.tsx`), `DragonHp.tsx`, `RollResult.tsx`, `RollLog.tsx`.

**Battle.tsx** (`"use client"`): `<section id="battle" ref={section} aria-labelledby="battle-title" className="relative h-svh overflow-hidden">`, `DiceScene` через `dynamic(..., { ssr: false })`. DOM-оверлей поверх канваса `pointer-events-none`, интерактивные элементы — `pointer-events-auto`. Раскладка (на 375×667 всё помещается):
- верх: `<h2>` «Брось d20» + строка «d20 + 7 против КД 17 · 20 — крит, 1 — провал»; `DragonHp`;
- центр: кость (канвас);
- низ: `RollResult`, кнопка, `RollLog`.
- Кнопка: «Атаковать (d20 + 7)»; `disabled` пока `pending`; при `hp <= 0` — «Новый бой» (`reset`). `whileHover`/`whileTap` на `motion.button`.
- `aria-live="polite"` на блоке результата.

**DiceScene.tsx**: `<Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 0, 5.5], fov: 40 }}>`. В JSX сцена сразу в **конечном** состоянии: камера близко, факел горит.
- Свет: ambient 0.3, `directionalLight`, `pointLight` «факел» (`#ff8a3d`, ref, `intensity` 25).
- `D20` в `<group>` (только сдвиг, без вращения), радиус ~1, масштаб по `viewport.width`, как в hero.
- Рунное кольцо (ref) под костью: две `torusGeometry` (тонкие, золотой `emissive`) + 8 маленьких `boxGeometry` по кругу. Лежит в плоскости XZ на `y = −1.15`. Это «руны» без Unicode.
- `<ContactShadows position={[0, -1.2, 0]} opacity={0.6} blur={2.5} scale={6} far={3} />` — мягкая тень кости на столе без shadow maps. В режиме `demand` перерисовывается только вместе с кадром.
- Scroll-таймлайн в `useGSAP` (`if (reduceMotion) return`): `gsap.timeline({ onUpdate: invalidate, scrollTrigger: { trigger: section, start: "top top", end: "+=120%", pin: true, scrub: 1 } })` с `.from(camera.position, { z: 10, ease: "none" })`, `.from(torch, { intensity: 0 }, "<")`, `.from(ring.rotation, { y: -Math.PI }, "<")`. Смысл: «спускаешься к столу, факелы разгораются, руны проворачиваются». **`from`, а не `to`**: при reduced motion таймлайн не создаётся, и сцена остаётся в красивом конечном виде.
- Камера движется только по оси Z, кость в начале координат, поэтому направление «кость → камера» при скролле не меняется, и выпавшая грань смотрит в камеру при любом прогрессе скролла.
- Скролл не трогает вращение кости и её родителя: вращение принадлежит только таймлайну броска, анимации не спорят за одно свойство.

**DragonHp.tsx**: «Игнис · КД 17», полоса HP — `motion.div` с `animate={{ scaleX: hp / max }}` и `style={{ originX: 0 }}` (transform, а не width: без layout). Тряска при уроне через `useAnimate`: в `useEffect([hp])`, если `hp` уменьшился (предыдущее значение в ref), `animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 })`. При reduced motion тряски нет. Это не setState, поэтому правило `set-state-in-effect` не нарушается. При `hp === 0` — надпись «Игнис повержен!».

**RollResult.tsx**: большое число `total` (`font-display`, `tabular-nums`) и разбор «d20: 18 + 7 = 25 против КД 17 → Попадание, урон 4 + 3 + 4 = 11».
- Счётчик: `const mv = useMotionValue(0)`, `const shown = useTransform(mv, (v) => Math.round(v))`, вывод `<motion.span>{shown}</motion.span>` (React не перерисовывается на каждый кадр). В `useEffect([last?.id])`: `const c = animate(mv, last.total, { duration: 0.6 }); return () => c.stop();`, при reduced motion — `mv.set(last.total)`. `MotionConfig` не влияет на standalone `animate()`, поэтому reduced motion проверяем сами.
- Метка исхода: «КРИТ!» (gold) / «Провал» (crimson) / «Попадание» / «Промах». Пока бросков не было — «—».

**RollLog.tsx**: `<ul>` до 4 записей, `<AnimatePresence initial={false} mode="popLayout">`, элементы `motion.li layout key={id}` с `initial={{ opacity: 0, y: -8 }}`, `animate={{ opacity: 1, y: 0 }}`, `exit={{ opacity: 0 }}`. Новая запись въезжает сверху, остальные плавно сдвигаются (`layout`), пятая уходит с exit. Текст записи: исход + «урон N» + короткая реплика мастера из массива по `id % length` (детерминированно, без random в рендере).

**Поток броска:** клик → `roll()` в `useBattle` (там `rollDie` и `resolveAttack`) → `dispatch({ type: "roll" })` → `state.pending` → `D20` запускает таймлайн по `pending.id` → `onComplete` → `settle()` → HP, лог, счётчик, тряска; в hero (если вернуться наверх) обновлённая полоска и поза дракона.

**Приёмка секции:** pin держит секцию 120% высоты экрана; скролл приближает камеру, зажигает факел и проворачивает кольцо; бросок можно сделать в любой момент пина; во время броска кнопка заблокирована; число в UI = цифра на верхней грани; крит/провал подсвечивают кость; без скролла и анимаций канвас не рисует кадры (проверить Performance); при reduced motion нет pin, есть мгновенный результат; на 375px ничего не обрезано.

### 3.5. Rules (бывший Approach)

**Файл:** `src/components/Rules.tsx`. Механика та же: `gsap.from("[data-reveal]", { y: 40, autoAlpha: 0, stagger: 0.12, scrollTrigger })` в `useGSAP` со `scope`; GSAP двигает `<li>`, Motion (`whileHover: { y: -6, borderColor: gold }`) — `<article>`.
Карточки: «Бросок атаки — d20 + 7. Сумма ≥ КД 17 — попал»; «Натуральная 20 — критическое попадание: кубики урона удваиваются»; «Натуральная 1 — промах, даже если сумма больше КД». Каждая карточка — заодно объяснение для интервьюера, какой файл это делает (одна строка `text-muted`).
**Приёмка:** то же, что сейчас у Approach; reduced motion — без анимации.

### 3.6. Бестиарий

**Файлы:** `src/app/bestiary/page.tsx` (серверный, `metadata`: title «Бестиарий», своя description и `openGraph.title`), `src/components/bestiary/monsters.ts`, `src/components/bestiary/Bestiary.tsx` (`"use client"`).

**Данные** (`monsters.ts`; `id, name, kind, cr, ac, hp, stats[6], trait`):

| id | Имя | Тип | ПО | КД | HP | СИЛ ЛОВ ТЕЛ ИНТ МДР ХАР | Особенность |
|---|---|---|---|---|---|---|---|
| ignis | Игнис | молодой красный дракон | 10 | `DRAGON_AC` | `DRAGON_MAX_HP` | 23 10 21 14 11 19 | Огненное дыхание |
| goblin | Гоблин | гуманоид | 1/4 | 15 | 7 | 8 14 10 10 8 8 | Проворный побег |
| mimic | Мимик | чудовище | 2 | 12 | 58 | 17 12 15 5 13 8 | Притворяется сундуком |
| owlbear | Совомедведь | чудовище | 3 | 13 | 59 | 20 12 17 3 12 7 | Острое зрение и нюх |
| beholder | Бехолдер | аберрация | 13 | 18 | 180 | 10 14 18 17 15 17 | Антимагический конус |
| lich | Лич | нежить | 21 | 17 | 135 | 11 16 16 20 14 16 | Филактерия |

КД и HP Игниса берутся из констант `dnd.ts` — один источник правды с боем.

**Поведение:**
- Сетка `sm:grid-cols-2 lg:grid-cols-3`. Появление через variants: `list = { hidden: {}, show: { transition: { delayChildren: stagger(0.06) } } }`, `item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }`; `motion.ul initial="hidden" animate="show"`. В motion 14 `staggerChildren` помечен `@deprecated`, правильно `delayChildren: stagger(…)` (`stagger` импортируется из `"motion/react"`, проверено по типам).
- Variants висят на `motion.li`, а `layoutId` — на вложенной `motion.button`-карточке, чтобы y-анимация входа и layout-анимация не спорили (тот же принцип, что GSAP/Motion в Rules).
- Клик по карточке → `selectedId`. Модалка в `<AnimatePresence>`: фон `motion.div` (opacity, клик закрывает) + `motion.article layoutId={"card-" + id}` — карточка «вырастает» в лист характеристик; заголовок с `layoutId={"title-" + id}`. В листе: КД, HP, ПО, таблица 6 характеристик со значением и модификатором (`formatModifier(abilityModifier(score))`), особенность. У Игниса — ссылка «Сразиться» → `/#battle`.
- Доступность: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; кнопка «Закрыть» с `autoFocus`; Escape закрывает (`useEffect` с `keydown` и cleanup); после закрытия фокус возвращается на карточку (ref на кнопки).
- Карточка: имя (`font-display`), тип, «ПО · КД · HP», `whileHover={{ y: -4 }}`, `whileTap={{ scale: 0.97 }}`.

**Приёмка:** карточки появляются по очереди; клик плавно превращает карточку в модалку и обратно (exit через AnimatePresence); Escape, фон и «Закрыть» закрывают; на 375px модалка помещается и прокручивается; при reduced motion layout-анимации отключены (`MotionConfig reducedMotion="user"` уже в template) и модалка просто появляется.

### 3.7. Глобальное: reduced motion, адаптив, производительность

- **Reduced motion — сводка**: hero без Float, крыльев, слежения, огня; Sparkles с `speed={0}`; Rules без reveal; Battle без pin/scrub, бросок мгновенный; без тряски HP и счётчика; бестиарий — через `MotionConfig`.
- **375px**: hero-текст не перекрывает голову дракона; в Battle кнопка ≥ 44px по высоте; модалка ≤ `100svh` с `overflow-y-auto`.
- **Производительность**: в драконе ~25–30 мешей (= draw calls) с малой сегментацией — это нормально, объединять геометрии не нужно (сказать на собесе, что можно `mergeGeometries`). Без shadow maps. Огонь — один draw call. `dpr={[1, 2]}` на обоих канвасах; hero `"never"` вне экрана, Battle `"demand"`.

## 4. Что удалить / переименовать

| Было | Стало |
|---|---|
| `src/app/work/page.tsx` | удалить → `src/app/bestiary/page.tsx` |
| `src/components/ProjectGrid.tsx` | удалить → `src/components/bestiary/Bestiary.tsx` + `monsters.ts` |
| `src/components/Approach.tsx` | переименовать в `Rules.tsx`, новые тексты и цвета |
| `src/components/hero/Knot.tsx` | удалить → `Dragon.tsx` (паттерны hover/useCursor/lerp/fit переносятся) |
| `src/components/hero/Particles.tsx` | удалить → `FireBreath.tsx` (паттерн `dummy` + `setMatrixAt` переносится) |
| `src/components/story/ScrollStory.tsx` | удалить → `src/components/battle/Battle.tsx` |
| `src/components/story/ScrollScene.tsx` | удалить → `src/components/battle/DiceScene.tsx` + `D20.tsx` + `d20Math.ts` |
| Geist / Geist_Mono в `layout.tsx` | Cormorant_SC + Alegreya |
| токены `accent`, `coral` | `gold`, `crimson`, `ember`, `surface` (найти все `text-accent`, `bg-accent/15`, `aria-pressed:border-accent` и т. п.) |
| ссылки на `/work` (hero, CTA, nav) | `/bestiary` или `#battle` |

Не трогать: `src/lib/gsap.ts`, `src/components/MotionLink.tsx`, `src/app/template.tsx`, `next.config.ts`, `package.json` (кроме случая, если что-то сломалось). Папку `out/` не коммитить и не править.

## 5. Механики для собеседования (основа для нового README)

| Механика | Где |
|---|---|
| `dynamic(..., { ssr: false })` + постер, отдельный чанк three.js | `hero/Hero.tsx`, `battle/Battle.tsx` |
| `<Canvas dpr={[1,2]}>`, `frameloop` `always`/`never` (useInView) | `hero/HeroScene.tsx` |
| `frameloop="demand"` + `invalidate()` из GSAP | `battle/DiceScene.tsx`, `battle/D20.tsx` |
| `useFrame` через ref и `delta`, `MathUtils.damp`, `lerp` c `1 - exp(-k·dt)` | `hero/Dragon.tsx` |
| Процедурная геометрия: Lathe, Capsule, Cone, Sphere, Shape, Tube/CatmullRom | `hero/Dragon.tsx` |
| События R3F (Raycaster): hover/click, `stopPropagation`, `useCursor` | `hero/Dragon.tsx`, `battle/D20.tsx` |
| Иерархия групп-шарниров (шея → голова → челюсть, крылья) | `hero/Dragon.tsx` |
| `InstancedMesh` + пул + `setMatrixAt`/`setColorAt`, аддитивный огонь, `frustumCulled` | `hero/FireBreath.tsx` |
| `getWorldPosition`/`getWorldDirection`: локальное и мировое пространство | `hero/FireBreath.tsx` |
| drei: `Float`, `Sparkles`, `Html` (отдельный React-root), `ContactShadows` | `HeroScene.tsx`, `Dragon.tsx`, `DiceScene.tsx` |
| Своя UV-развёртка + `CanvasTexture`-атлас, `SRGBColorSpace` | `battle/d20Math.ts`, `battle/D20.tsx` |
| Кватернионы: `setFromUnitVectors`, `setFromAxisAngle`, порядок `multiply`; Euler для полных оборотов | `battle/d20Math.ts`, `battle/D20.tsx` |
| GSAP: `from` + `stagger` + ScrollTrigger | `Rules.tsx` |
| GSAP: pin + scrub, `from()` для конечного состояния по умолчанию | `battle/DiceScene.tsx` |
| GSAP timeline: позиции `"<"` / `"-=0.6"`, `bounce.out`, `yoyo`, `onComplete` → React | `battle/D20.tsx` |
| `useGSAP`: cleanup, `scope`, `dependencies`, `revertOnUpdate` | `Rules.tsx`, `DiceScene.tsx`, `D20.tsx` |
| Motion: `useMotionValue` + `animate` + `useTransform` (счётчик без ре-рендеров) | `battle/RollResult.tsx` |
| Motion: `useAnimate` (императивная тряска) | `battle/DragonHp.tsx` |
| Motion: `AnimatePresence` + `layout` + `mode="popLayout"` | `battle/RollLog.tsx` |
| Motion: variants + `delayChildren: stagger()` | `bestiary/Bestiary.tsx` |
| Motion: `layoutId` (shared element) + `AnimatePresence` exit | `bestiary/Bestiary.tsx` |
| Motion: `whileHover`/`whileTap`, `MotionConfig reducedMotion`, переход в `template.tsx` | `Rules.tsx`, `Battle.tsx`, `template.tsx` |
| React: `useReducer` + Context, чистый reducer, random только в обработчике, контекст внутри `<Canvas>` | `battle/BattleContext.tsx`, `lib/dnd.ts` |
| Чистые функции правил (легко покрыть тестами) | `lib/dnd.ts` |
| Next: `metadata`, `next/font/google` с кириллицей, static export + `basePath`, `template.tsx` | `app/*` |
| Доступность: reduced motion, `aria-live`, диалог с фокусом и Escape | везде, `Bestiary.tsx` |

**Сознательно не вошло (и что сказать):** drag/`Reorder` (демо и так насыщено; `drag` + `dragConstraints` — это 2 пропа), Lottie (нужен JSON из After Effects), glTF (`useGLTF` + Draco/KTX2), постпроцессинг Bloom (отдельный пакет), shadow maps (дорого, вместо них ContactShadows), drei `Text`/`Environment` (тянут ассеты из сети).

## 6. Риски и подводные камни

1. **Сетевые ассеты через drei.** `Text`, `Text3D`, `Environment preset`, `useTexture(url)` — запрещены (§0). Проверка: Network после полной загрузки.
2. **Зеркальные / перевёрнутые цифры** — порядок вершин и `flipY`, см. §3.3. Проверить глазами все 20 граней (временно крутить кость в dev).
3. **z-fighting цифр** — снят атласом. Если исполнитель всё же выберет плоскости: смещение по нормали ≥ 0.002·R и `polygonOffset` у материала — но лучше атлас.
4. **Кватернион не даёт «полных оборотов»** — обороты только через Euler (+2πk), после нормализации текущего угла.
5. **Порядок `multiply`** — `q2.multiply(q1)` = сначала q1; перепутать — цифра повернётся криво.
6. **Конкуренция анимаций за одно свойство**: скролл не трогает вращение кости и её родителя; GSAP и Motion не анимируют один элемент; variants и `layoutId` — на разных элементах.
7. **Pin и transform у предков**: у предков `#battle` не должно быть `transform`/`filter`/`will-change: transform` (иначе `position: fixed` в pin сломается). `template.tsx` анимирует только opacity — не менять. Тряска (`useAnimate`) — только внутри секции.
8. **Порядок ScrollTrigger**: pin создаётся после загрузки чанка DiceScene. Триггеры выше (Rules) от этого не страдают. Если добавить триггеры **ниже** pinned-секции — вызвать `ScrollTrigger.refresh()` после монтирования сцены.
9. **`demand` и анимации**: всё, что движется в DiceScene, должно вызывать `invalidate()` (roll-таймлайн, scroll-таймлайн). Не класть в этот канвас `Float`/`Sparkles` (у них своя анимация через useFrame, в demand они замрут).
10. **`<Html>` без контекста** — отдельный React-root, данные только пропсами.
11. **Гидрация**: в рендере нет `Math.random`/`Date`; начальное состояние боя детерминировано; `useReducedMotion()` на сервере `null` → `?? false`; канвасы только на клиенте.
12. **Новые правила линтера** (§0.3): мутировать three-объекты только в `useFrame`, обработчиках и `useGSAP`/эффектах, не в рендере; в `useEffect` не вызывать setState синхронно (счётчик — motion value, а не state). Если `immutability` ругается на модульный пул FireBreath — перенести пул в `useRef`.
13. **InstancedMesh culling**: bounding sphere считается один раз, улетевшие частицы пропадут → `frustumCulled={false}`.
14. **CanvasTexture**: без `colorSpace = SRGBColorSpace` цвета блёклые; шрифт — только системный (`Georgia, serif`), иначе на момент рисования шрифт next/font может быть не загружен.
15. **Unicode-руны** — нет в шрифтах (§1).
16. **Производительность hero на телефоне**: Sparkles ≤ 60, огонь ≤ 160, сегментация примитивов низкая; при просадке первым делом уменьшить `dpr` до `[1, 1.5]`.
17. **GitHub Pages / basePath**: никаких абсолютных путей вида `"/..."` в `fetch`/`src`; ссылки только через `<Link>`. Старый URL `/work` станет 404 — это ок.
18. **Двойной бросок**: защита и в reducer (игнор при `pending`), и в UI (`disabled`).

## 7. Порядок реализации

После каждого шага: `npm run lint` и `npm run build` зелёные, проверить в браузере (desktop + 375px).

1. **Тема**: `globals.css` (токены), `layout.tsx` (шрифты, metadata, шапка), `/work` → `/bestiary` (временная заглушка), удалить `ProjectGrid.tsx`, обновить ссылки.
2. **Правила и состояние**: `lib/dnd.ts`, `battle/BattleContext.tsx`, обернуть главную в `BattleProvider`.
3. **d20**: `d20Math.ts` (FACES, номера, UVS, атлас, `faceQuaternion`) + dev-проверка из §3.3; `D20.tsx`; `DiceScene.tsx` (кольцо, ContactShadows, scroll-таймлайн с `from`); `Battle.tsx` с кнопкой. Удалить `story/`.
4. **UI боя**: `RollResult.tsx`, `RollLog.tsx`, `DragonHp.tsx`.
5. **Hero**: `Dragon.tsx` (сначала статичная модель, потом useFrame-поведение, потом связь с боем и `Html`), `FireBreath.tsx`, `HeroScene.tsx` (Float, Sparkles, свет). Удалить `Knot.tsx`, `Particles.tsx`.
6. **Rules.tsx** вместо `Approach.tsx`.
7. **Бестиарий**: `monsters.ts`, `Bestiary.tsx`, `page.tsx` с metadata.
8. **Проход по качеству**: reduced motion (эмуляция в DevTools → Rendering), 375px, Network (нет внешних запросов), Performance (demand-канвас простаивает, hero стоит вне экрана), финальные `lint` + `build`.
9. **README**: переписать раздел «Что где и как объяснить» по таблице §5, обновить название и описание проекта, раздел «Чего здесь нет».
