export const date = (days: number) =>
  days === 65535
    ? null
    : new Date(Date.UTC(1891, 9, 23) + days * 86400000)
        .toISOString()
        .slice(0, 10);

export function cadastro(flags: number, prefix: number) {
  const state = flags & 7,
    p = [0, 1, 3, 5][(flags >> 3) & 3];
  if (state >= 5) throw Error("Flags inválidas");
  // Prefix 511 is reserved for nature 8885. Recompute the check digit.
  let nature = prefix + ((flags & 64) << 2);
  if (nature === 511) nature = 888;
  const r =
    (4 * Math.floor(nature / 100) +
      3 * (Math.floor(nature / 10) % 10) +
      2 * (nature % 10)) %
    11;
  const j = nature * 10 + (r < 2 ? 0 : 11 - r);
  return {
    porte: String(p).padStart(2, "0"),
    natureza_juridica: String(j).padStart(4, "0"),
    matriz_filial: flags & 32 ? ("2" as const) : ("1" as const),
    simples: state === 4 ? null : !!(state & 2),
    mei: state === 4 ? null : !!(state & 1),
  };
}
