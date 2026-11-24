"use client";

import { useCallback, useMemo, useReducer } from "react";
import { countCharacters } from "@/lib/content/text";
import type { PostVariation, VariationKey } from "@/types";

const HISTORY_LIMIT = 50;

type History = { past: string[]; future: string[] };

interface State {
  variations: PostVariation[];
  selected: VariationKey;
  history: Partial<Record<VariationKey, History>>;
}

type Action =
  | { type: "load"; variations: PostVariation[]; selected: VariationKey }
  | { type: "select"; key: VariationKey }
  | { type: "type"; key: VariationKey; content: string }
  | { type: "apply"; key: VariationKey; content: string }
  | { type: "undo"; key: VariationKey }
  | { type: "redo"; key: VariationKey };

function withContent(variations: PostVariation[], key: VariationKey, content: string) {
  return variations.map((v) => (v.key === key ? { ...v, content, characterCount: countCharacters(content) } : v));
}

function reducer(state: State, action: Action): State {
  if (action.type === "load") {
    const selected = action.variations.some((v) => v.key === action.selected) ? action.selected : (action.variations[0]?.key ?? "professional");
    return { variations: action.variations, selected, history: {} };
  }
  if (action.type === "select") return { ...state, selected: action.key };

  const variation = state.variations.find((v) => v.key === action.key);
  if (!variation) return state;
  const history = state.history[action.key] ?? { past: [], future: [] };

  switch (action.type) {
    case "type":
      // Keystrokes rely on the textarea's native undo; only invalidate redo.
      return {
        ...state,
        variations: withContent(state.variations, action.key, action.content),
        history: { ...state.history, [action.key]: { past: history.past, future: [] } },
      };
    case "apply":
      if (action.content === variation.content) return state;
      return {
        ...state,
        variations: withContent(state.variations, action.key, action.content),
        history: {
          ...state.history,
          [action.key]: { past: [...history.past, variation.content].slice(-HISTORY_LIMIT), future: [] },
        },
      };
    case "undo": {
      const previous = history.past.at(-1);
      if (previous === undefined) return state;
      return {
        ...state,
        variations: withContent(state.variations, action.key, previous),
        history: { ...state.history, [action.key]: { past: history.past.slice(0, -1), future: [variation.content, ...history.future] } },
      };
    }
    case "redo": {
      const [next, ...rest] = history.future;
      if (next === undefined) return state;
      return {
        ...state,
        variations: withContent(state.variations, action.key, next),
        history: { ...state.history, [action.key]: { past: [...history.past, variation.content], future: rest } },
      };
    }
  }
}

export function useVariations() {
  const [state, dispatch] = useReducer(reducer, { variations: [], selected: "professional", history: {} });

  const current = useMemo(
    () => state.variations.find((v) => v.key === state.selected) ?? state.variations[0],
    [state.variations, state.selected],
  );
  const history = current ? state.history[current.key] : undefined;

  return {
    variations: state.variations,
    selected: state.selected,
    current,
    canUndo: Boolean(history?.past.length),
    canRedo: Boolean(history?.future.length),
    load: useCallback((variations: PostVariation[], selected: VariationKey) => dispatch({ type: "load", variations, selected }), []),
    select: useCallback((key: VariationKey) => dispatch({ type: "select", key }), []),
    type: useCallback((key: VariationKey, content: string) => dispatch({ type: "type", key, content }), []),
    apply: useCallback((key: VariationKey, content: string) => dispatch({ type: "apply", key, content }), []),
    undo: useCallback((key: VariationKey) => dispatch({ type: "undo", key }), []),
    redo: useCallback((key: VariationKey) => dispatch({ type: "redo", key }), []),
  };
}
