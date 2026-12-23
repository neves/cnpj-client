export interface CadastroAtivo {
  razao_social: string;
  porte: string;
  data_abertura: string | null;
  natureza_juridica: string;
  matriz_filial: "1" | "2";
  cnae_principal: string;
  nome_fantasia: string | null;
  cep: string | null;
  numero: string | null;
  complemento: string | null;
  simples: boolean | null;
  mei: boolean | null;
}
const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Asset de CNPJ inválido ou incompatível");
}
function flag(n: number) {
  check(n < 3);
  return n === 2 ? null : n === 1;
}

function lookup(
  buffer: ArrayBuffer,
  id: string,
  file: number,
  q: number,
  order: number,
): CadastroAtivo | null {
  const b = new Uint8Array(buffer), view = new DataView(buffer);
  check(
    b.length >= 633 && b[0] === 67 && b[1] === 50 &&
      view.getUint16(2, true) === file,
  );
  const n = view.getUint16(4, true), primary = view.getUint16(6, true);
  // 8 header bytes, 5,000 presence bits, then five bytes per exceptional order.
  const start = 633 + 5 * (n - primary);
  check(primary <= 5000 && primary <= n && start + 14 * n <= b.length);
  let i = 0;
  if (order === 1) {
    if (!(b[8 + (q >> 3)] & (1 << (q & 7)))) return null;
    for (let j = 0; j < q; j++) i += (b[8 + (j >> 3)] >> (j & 7)) & 1;
    check(i < primary);
  } else {
    for (i = primary; i < n; i++) {
      const pos = 633 + 5 * (i - primary);
      if (
        view.getUint32(pos, true) + b[pos + 4] * 2 ** 32 === q * 2 ** 21 + order
      ) break;
    }
    if (i === n) return null;
  }
  const col = (k: number) => b[start + k * n + i];
  let days = 0;
  for (let j = 0; j <= i; j++) {
    days = (days + b[start + j] + 256 * b[start + n + j]) & 65535;
  }
  const f = col(2), p = col(3), j = col(4) + 256 * col(5);
  const main = col(6) + 256 * col(7) + 65536 * (col(8) >> 7);
  const sub = col(8) & 127;
  check(p < 100 && j < 10000 && main < 100000 && sub < 100);
  // Length zero means null. One denotes a present, empty string.
  let lens = start + 9 * n, at = lens + 5 * n;
  const values: (string | null)[] = [];
  for (let k = 0; k < 5; k++) {
    let from = at;
    for (let r = 0; r < n; r++) {
      if (r === i) from = at;
      const len = b[lens + r];
      if (len) at += len - 1;
    }
    const len = b[lens + i];
    values.push(len ? text.decode(b.subarray(from, from + len - 1)) : null);
    lens += n;
  }
  const [name, nome_fantasia, cep, numero, complemento] = values;
  check(at === b.length && name !== null);
  const prefix = f & 128
    ? id.slice(0, 2) + "." + id.slice(2, 5) + "." + id.slice(5, 8) + " "
    : "";
  return {
    razao_social: prefix + name,
    porte: String(p).padStart(2, "0"),
    natureza_juridica: String(j).padStart(4, "0"),
    data_abertura: days === 65535
      ? null
      : new Date(Date.UTC(1891, 9, 23) + days * 86400000).toISOString().slice(
        0,
        10,
      ),
    matriz_filial: f & 16 ? "2" : "1",
    cnae_principal: String(main * 100 + sub).padStart(7, "0"),
    nome_fantasia,
    cep,
    numero,
    complemento,
    simples: flag((f >> 2) & 3),
    mei: flag(f & 3),
  };
}

export function criarAutocompleteCnpj(
  base: string,
  obter: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  return async function consultar(
    input: string,
  ): Promise<CadastroAtivo | null> {
    const raw = input.toUpperCase();
    if (
      !/^(?:\d{8}[0-9A-Z]{4}\d{2}|\d{2}\.\d{3}\.\d{3}\/[0-9A-Z]{4}-\d{2}|\d{12})$/
        .test(raw)
    ) throw TypeError("CNPJ inválido");
    const id = raw.replace(/[.\/-]/g, "");
    const root = +id.slice(0, 8), order = parseInt(id.slice(8, 12), 36);
    if (!order) return null;
    for (let i = 12; i < id.length; i++) {
      let sum = 0;
      for (let j = i; j--;) {
        sum += (id.charCodeAt(j) - 48) * (2 + (i - 1 - j) % 8);
      }
      if (sum * 10 % 11 % 10 !== +id[i]) return null;
    }
    const file = (root + 7919 * (order - 1)) % 20000;
    const path = String(file).padStart(5, "0");
    const res = await obter(
      base.replace(/\/$/, "") + "/" + path.slice(0, 3) + "/" + path.slice(3) +
        ".bin",
      { redirect: "error" },
    );
    if (res.status !== 200 || !res.body) {
      await res.body?.cancel();
      throw Error("Erro HTTP no asset de CNPJ: " + res.status);
    }
    const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
    return lookup(
      await new Response(stream).arrayBuffer(),
      id,
      file,
      Math.floor(root / 20000),
      order,
    );
  };
}

export interface OpcoesCnpj {
  /** Origem dos assets C2. O padrão usa a base pública. */
  url?: string;
  fetch?: typeof globalThis.fetch;
}

/** Consulta o cadastro de um estabelecimento ativo por CNPJ exato. */
export function criarClienteCnpj(opcoes: OpcoesCnpj = {}) {
  const buscarCnpj = criarAutocompleteCnpj(
    opcoes.url ?? "https://autocomplete-v2.cnpjs.workers.dev",
    opcoes.fetch,
  );
  return { buscarCnpj };
}
