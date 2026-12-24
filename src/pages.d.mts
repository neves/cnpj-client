import type { Competencia } from "./resumo.js";
type Linha =
  [number, number] | [1, number, number, number, number, number, number];
export function scan(
  month: Competencia,
): (
  bytes: Uint8Array,
  group: number,
  branch: boolean,
  visit: (root: number, key: number, row: Linha | null) => void,
) => void;
