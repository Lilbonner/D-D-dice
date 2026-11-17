import { DRAGON_AC, DRAGON_MAX_HP } from "@/lib/dnd";

export type Monster = {
  id: string;
  name: string;
  kind: string;
  cr: string;
  ac: number;
  hp: number;
  // СИЛ, ЛОВ, ТЕЛ, ИНТ, МДР, ХАР
  stats: [number, number, number, number, number, number];
  trait: string;
};

export const ABILITIES = ["СИЛ", "ЛОВ", "ТЕЛ", "ИНТ", "МДР", "ХАР"];

export const MONSTERS: Monster[] = [
  // КД и HP Игниса — из констант боя: один источник правды.
  { id: "ignis", name: "Игнис", kind: "молодой красный дракон", cr: "10", ac: DRAGON_AC, hp: DRAGON_MAX_HP, stats: [23, 10, 21, 14, 11, 19], trait: "Огненное дыхание" },
  { id: "goblin", name: "Гоблин", kind: "гуманоид", cr: "1/4", ac: 15, hp: 7, stats: [8, 14, 10, 10, 8, 8], trait: "Проворный побег" },
  { id: "mimic", name: "Мимик", kind: "чудовище", cr: "2", ac: 12, hp: 58, stats: [17, 12, 15, 5, 13, 8], trait: "Притворяется сундуком" },
  { id: "owlbear", name: "Совомедведь", kind: "чудовище", cr: "3", ac: 13, hp: 59, stats: [20, 12, 17, 3, 12, 7], trait: "Острое зрение и нюх" },
  { id: "beholder", name: "Бехолдер", kind: "аберрация", cr: "13", ac: 18, hp: 180, stats: [10, 14, 18, 17, 15, 17], trait: "Антимагический конус" },
  { id: "lich", name: "Лич", kind: "нежить", cr: "21", ac: 17, hp: 135, stats: [11, 16, 16, 20, 14, 16], trait: "Филактерия" },
];
