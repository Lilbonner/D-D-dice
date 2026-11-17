// Правила боя по D&D 5e (упрощённо). Чистые функции и константы — их легко покрыть тестами.

export const ATTACK_BONUS = 7;
export const DRAGON_AC = 17;
export const DRAGON_MAX_HP = 40;
// Урон 2d6 + 4.
export const DAMAGE_DICE = 2;
export const DAMAGE_BONUS = 4;

export type Attack = {
  d20: number;
  total: number;
  hit: boolean;
  crit: boolean;
  fumble: boolean;
  damage: number;
  damageRolls: number[];
};

// Вызывать только из обработчиков событий: Math.random в рендере ломает гидрацию.
export function rollDie(sides: number) {
  return 1 + Math.floor(Math.random() * sides);
}

export function resolveAttack(d20: number): Attack {
  const crit = d20 === 20;
  const fumble = d20 === 1;
  const total = d20 + ATTACK_BONUS;
  // Натуральная 1 промахивается всегда, натуральная 20 всегда попадает.
  const hit = crit || (!fumble && total >= DRAGON_AC);
  // Крит удваивает кубики урона, но не бонус.
  const damageRolls = hit ? Array.from({ length: crit ? DAMAGE_DICE * 2 : DAMAGE_DICE }, () => rollDie(6)) : [];
  const damage = hit ? damageRolls.reduce((sum, r) => sum + r, 0) + DAMAGE_BONUS : 0;
  return { d20, total, hit, crit, fumble, damage, damageRolls };
}

export function outcomeLabel({ crit, fumble, hit }: Attack) {
  if (crit) return "КРИТ!";
  if (fumble) return "Провал";
  return hit ? "Попадание" : "Промах";
}

export function abilityModifier(score: number) {
  return Math.floor((score - 10) / 2);
}

// Типографский минус «−», а не дефис.
export function formatModifier(n: number) {
  return n >= 0 ? `+${n}` : `−${-n}`;
}
