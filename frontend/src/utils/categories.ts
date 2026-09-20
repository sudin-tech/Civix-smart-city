import { CATEGORY_LABEL, slugToLabel } from "./format";

export function categoryGuess(code: string): string {
  return CATEGORY_LABEL[code] ?? slugToLabel(code);
}

export function subcategoryLabel(code: string | null | undefined): string {
  if (!code) return "";
  return slugToLabel(code);
}