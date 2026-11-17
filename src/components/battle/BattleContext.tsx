"use client";

import { createContext, use, useReducer, type ReactNode } from "react";
import { DRAGON_MAX_HP, resolveAttack, rollDie, type Attack } from "@/lib/dnd";

export type LogEntry = Attack & { id: number };

type State = { hp: number; pending: LogEntry | null; log: LogEntry[]; nextId: number };
type Action = { type: "roll"; attack: Attack } | { type: "settle" } | { type: "reset" };

// Начальное состояние детерминировано: сервер и клиент рендерят одно и то же.
const initialState: State = { hp: DRAGON_MAX_HP, pending: null, log: [], nextId: 1 };

// Reducer чистый: StrictMode вызывает его дважды, результат должен совпасть.
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "roll":
      // Защита от двойного броска и от атаки поверженного дракона.
      if (state.pending || state.hp <= 0) return state;
      return { ...state, pending: { ...action.attack, id: state.nextId }, nextId: state.nextId + 1 };
    case "settle":
      if (!state.pending) return state;
      return {
        ...state,
        hp: Math.max(0, state.hp - state.pending.damage),
        log: [state.pending, ...state.log].slice(0, 4),
        pending: null,
      };
    case "reset":
      // nextId не сбрасываем: ключи записей лога остаются уникальными.
      return { ...initialState, nextId: state.nextId };
  }
}

type Battle = { state: State; roll: () => void; settle: () => void; reset: () => void };

const BattleContext = createContext<Battle | null>(null);

export function BattleProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  // Случайность только здесь, в обработчике клика; в reducer уходит готовый результат.
  const roll = () => dispatch({ type: "roll", attack: resolveAttack(rollDie(20)) });
  const settle = () => dispatch({ type: "settle" });
  const reset = () => dispatch({ type: "reset" });

  return <BattleContext value={{ state, roll, settle, reset }}>{children}</BattleContext>;
}

export function useBattle() {
  const battle = use(BattleContext);
  if (!battle) throw new Error("useBattle нужно вызывать внутри <BattleProvider>");
  return battle;
}
