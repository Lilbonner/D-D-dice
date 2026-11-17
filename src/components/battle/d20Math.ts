import * as THREE from "three";

// Чистая математика d20, без React. Всё считается один раз при загрузке модуля (только JS-массивы, без GPU).

export type Face = { normal: THREE.Vector3; center: THREE.Vector3; up: THREE.Vector3 };

// detail = 0 → non-indexed геометрия: грань i — это вершины 3i, 3i+1, 3i+2.
const position = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");

export const FACES: Face[] = Array.from({ length: position.count / 3 }, (_, i) => {
  const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, 3 * i + k));
  const center = a.clone().add(b).add(c).divideScalar(3);
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  // «Верх» цифры смотрит на вершину a — ей в текстуре соответствует верхняя точка треугольника.
  const up = a.clone().sub(center).normalize();
  return { normal, center, up };
});

// Как на настоящей кости: противоположные грани в сумме дают 21.
function numberFaces() {
  const numbers = new Array<number>(FACES.length).fill(0);
  let k = 1;
  FACES.forEach((face, i) => {
    if (numbers[i]) return;
    const opposite = FACES.findIndex((f) => f.normal.dot(face.normal) < -0.999);
    numbers[i] = k;
    numbers[opposite] = 21 - k;
    k++;
  });
  return numbers;
}

export const FACE_NUMBERS = numberFaces();
export const FACE_BY_NUMBER: Record<number, number> = Object.fromEntries(FACE_NUMBERS.map((n, i) => [n, i]));

// Атлас 5×4 ячеек по 256px: одна текстура на все грани — один материал и никакого z-fighting.
const COLS = 5;
const ROWS = 4;
const CELL = 256;
// Треугольник в координатах ячейки (y вниз): A сверху, B слева снизу, C справа снизу.
const TRIANGLE = [
  [0.5, 0.1],
  [0.07, 0.85],
  [0.93, 0.85],
] as const;
const CENTROID = [0.5, (0.1 + 0.85 + 0.85) / 3] as const;

// Вершины a, b, c грани → точки A, B, C её ячейки. «1 −», потому что у CanvasTexture flipY = true.
// Вершины грани идут против часовой снаружи, A → B → C в UV (y вверх) тоже, поэтому цифры не зеркальные.
export const UVS = new Float32Array(
  FACES.flatMap((_, i) =>
    TRIANGLE.flatMap(([x, y]) => [((i % COLS) + x) / COLS, 1 - (Math.floor(i / COLS) + y) / ROWS]),
  ),
);

export function drawFaceAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = COLS * CELL;
  canvas.height = ROWS * CELL;
  const ctx = canvas.getContext("2d")!;
  // Фон всей текстуры = цвет грани: при фильтрации на стыках не будет светлых швов.
  ctx.fillStyle = "#2a1410";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = ctx.fillStyle = "#d4a24c";
  ctx.lineWidth = 4;
  // Системный шрифт: шрифт next/font к моменту рисования может ещё не загрузиться.
  ctx.font = "bold 80px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  FACE_NUMBERS.forEach((n, i) => {
    const x0 = (i % COLS) * CELL;
    const y0 = Math.floor(i / COLS) * CELL;
    const cx = x0 + CENTROID[0] * CELL;
    const cy = y0 + CENTROID[1] * CELL;
    // Золотая рамка чуть внутри края грани (сжимаем треугольник к центроиду).
    ctx.beginPath();
    for (const [x, y] of TRIANGLE) ctx.lineTo(cx + (x - CENTROID[0]) * CELL * 0.88, cy + (y - CENTROID[1]) * CELL * 0.88);
    ctx.closePath();
    ctx.stroke();
    ctx.fillText(String(n), cx, cy);
    // Как на настоящих костях: подчёркивание отличает 6 от 9.
    if (n === 6 || n === 9) ctx.fillRect(cx - 18, cy + 34, 36, 5);
  });
  return canvas;
}

// Поворот кости, при котором грань face смотрит в камеру, а её цифра стоит прямо.
export function faceQuaternion(face: Face, toCamera: THREE.Vector3, cameraUp: THREE.Vector3) {
  // 1. Кратчайший поворот нормали грани на камеру.
  const q1 = new THREE.Quaternion().setFromUnitVectors(face.normal, toCamera);
  // 2. Крен вокруг оси взгляда: «верх» цифры → «верх» камеры, спроецированный на плоскость грани.
  const up1 = face.up.clone().applyQuaternion(q1);
  const target = cameraUp.clone().addScaledVector(toCamera, -cameraUp.dot(toCamera)).normalize();
  const angle = Math.atan2(up1.clone().cross(target).dot(toCamera), up1.dot(target));
  const q2 = new THREE.Quaternion().setFromAxisAngle(toCamera, angle);
  // a.multiply(b) = a·b: сначала применяется q1, потом q2.
  return q2.multiply(q1);
}

// Ориентация для выпавшего числа n. Родитель кости не вращается, поэтому мировое направление = локальному.
export function orientationFor(n: number, die: THREE.Object3D, camera: THREE.Camera) {
  const toCamera = camera.position.clone().sub(die.getWorldPosition(new THREE.Vector3())).normalize();
  const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  return faceQuaternion(FACES[FACE_BY_NUMBER[n]], toCamera, cameraUp);
}

// Dev-проверка математики (в production-сборке этот блок вырезается).
if (process.env.NODE_ENV !== "production") {
  const toCamera = new THREE.Vector3(0, 0, 1);
  const cameraUp = new THREE.Vector3(0, 1, 0);
  for (let n = 1; n <= 20; n++) {
    const face = FACES[FACE_BY_NUMBER[n]];
    const opposite = FACES.findIndex((f) => f.normal.dot(face.normal) < -0.999);
    const q = faceQuaternion(face, toCamera, cameraUp);
    console.assert(FACE_NUMBERS[opposite] === 21 - n, `d20: грань ${n} напротив ${FACE_NUMBERS[opposite]}`);
    console.assert(face.normal.dot(face.center.clone().normalize()) > 0.999, `d20: нормаль грани ${n}`);
    console.assert(face.normal.clone().applyQuaternion(q).dot(toCamera) > 0.999, `d20: грань ${n} не к камере`);
    console.assert(face.up.clone().applyQuaternion(q).dot(cameraUp) > 0.999, `d20: цифра ${n} не прямо`);
  }
}
