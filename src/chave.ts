export function validar(input: string) {
  const raw = input.toUpperCase();
  if (
    !/^(?:\d{8}[0-9A-Z]{4}\d{2}|\d{2}\.\d{3}\.\d{3}\/[0-9A-Z]{4}-\d{2}|\d{12})$/.test(
      raw,
    )
  )
    throw TypeError("CNPJ inválido");
  const id = raw.replace(/[.\/-]/g, "");
  const root = +id.slice(0, 8),
    order = parseInt(id.slice(8, 12), 36);
  if (!order) return null;
  for (let i = 12; i < id.length; i++) {
    let sum = 0;
    for (let j = i; j--;) {
      sum += (id.charCodeAt(j) - 48) * (2 + ((i - 1 - j) % 8));
    }
    if (((sum * 10) % 11) % 10 !== +id[i]) return null;
  }
  return { id, root, order };
}
