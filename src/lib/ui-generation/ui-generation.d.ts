// Types for the transitions.dev UI generation runtime (ui-generation.js), covering what this app uses.
export interface GenerationRun {
  finished: Promise<HTMLElement>;
  cancel: () => void;
  element: HTMLElement;
}

export interface GenerateOptions {
  variant?: "ui" | "generation" | "text" | "small-text" | "image" | "auto" | "scan" | "analyze";
  mode?: "skeleton" | "skeleton-texts";
  duration?: number;
  delay?: number;
  steps?: string[];
  done?: string;
  title?: string;
  maxParts?: number;
  keys?: number;
  onDone?: (el: HTMLElement) => void;
}

export function generate(element: HTMLElement, options?: GenerateOptions): GenerationRun;
