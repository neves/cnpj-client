export interface CadastroInativo extends CadastroAtivo {
  situacao_cadastral: string;
  motivo_situacao_cadastral: string;
  data_situacao_cadastral: string | null;
}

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
  email: string | null;
  telefone_1: string | null;
  telefone_2: string | null;
  mei: boolean | null;
}
// IDs are part of the C5 file format.
const domains =
  "gmail.com|hotmail.com|yahoo.com.br|outlook.com|terra.com.br|uol.com.br|icloud.com|bol.com.br|contabilizei.com.br|maismei.com.br"
    .split("|");
const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Asset inválido");
}
function lookup(
  buffer: ArrayBuffer,
  id: string,
  file: number,
  q: number,
  order: number,
  expected?: number,
): CadastroAtivo | CadastroInativo | null {
  const b = new Uint8Array(buffer), view = new DataView(buffer);
  if (expected) check(b[1] === expected);
  const inactive = b[1] === 54;
  check(
    b.length >= 633 && b[0] === 67 && (inactive || b[1] === 53) &&
      view.getUint16(2, true) === file,
  );
  const n = view.getUint16(4, true), primary = view.getUint16(6, true);
  // 8 header bytes, 5,000 presence bits padded to 625 bytes, then five bytes per exceptional order.
  const start = 633 + 5 * (n - primary);
  check(
    primary <= 5000 && primary <= n &&
      start + (inactive ? 16 : 13) * n <= b.length,
  );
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
  const flags = col(2), state = flags & 7, p = [0, 1, 3, 5][flags >> 3 & 3];
  check(state < 5);
  // Prefix 511 is reserved for nature 8885. Recompute the check digit.
  let nature = col(3) + ((flags & 64) << 2);
  if (nature === 511) nature = 888;
  const r = (4 * Math.floor(nature / 100) + 3 * (Math.floor(nature / 10) % 10) +
    2 * (nature % 10)) % 11;
  const j = nature * 10 + (r < 2 ? 0 : 11 - r);
  const cnae = col(4) + 256 * col(5) + 65536 * col(6);
  check(cnae < 10000000);
  let at = start + (inactive ? 16 : 13) * n;
  // Each field has a separate UTF-8 block, in column order.
  const read = (k: number, fn: (x: number) => number = (x) => x) => {
    let v: string | null = null;
    for (let row = 0; row < n; row++) {
      const len = fn(b[start + k * n + row]);
      if (row === i && len) v = text.decode(b.subarray(at, at + len));
      at += len;
    }
    return v;
  };
  const name = read(7) ?? "",
    nome_fantasia = read(8),
    cep = read(12, (x) => x & 32 ? 8 : 0),
    numero = read(9),
    complemento = read(10);
  let email = read(11, (x) => x & 63);
  if (email && !(col(11) & 64)) {
    const domain = domains[col(12) & 31];
    check(!!domain);
    email += "@" + domain;
  }
  const telefone_1 = read(12, (x) => x & 64 ? 10 : 0),
    telefone_2 = read(12, (x) => x & 128 ? 10 : 0);
  check(at === b.length);
  const prefix = flags & 128
    ? id.slice(0, 2) + "." + id.slice(2, 5) + "." + id.slice(5, 8) + " "
    : "";
  const date = (days: number) =>
    days === 65535
      ? null
      : new Date(Date.UTC(1891, 9, 23) + days * 86400000).toISOString().slice(
        0,
        10,
      );
  const offset = inactive ? col(13) * 4 : 0;
  const pair =
    "011601700111013401120374032103180382031703720380036103150340033803410339033603440350035103490362034203460348035203530347034504630432041504640436048104130414080108710867087308540875080208370809080508150806086608040810080708310803083308080828083408390838081608930811"
      .slice(offset, offset + 4);
  check(pair.length === 4);
  return {
    ...(inactive
      ? {
        situacao_cadastral: pair.slice(0, 2),
        motivo_situacao_cadastral: pair.slice(2),
        data_situacao_cadastral: date(col(14) + 256 * col(15)),
      }
      : {}),
    razao_social: prefix + name,
    porte: String(p).padStart(2, "0"),
    natureza_juridica: String(j).padStart(4, "0"),
    data_abertura: date(days),
    matriz_filial: flags & 32 ? "2" : "1",
    cnae_principal: String(cnae).padStart(7, "0"),
    nome_fantasia,
    cep,
    numero,
    complemento,
    email,
    telefone_1,
    telefone_2,
    simples: state === 4 ? null : !!(state & 2),
    mei: state === 4 ? null : !!(state & 1),
  };
}

function createLookup(
  base: string,
  obter: (url: string, init: RequestInit) => Promise<Response> = fetch,
  expected?: number,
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
      expected,
    );
  };
}

export function criarAutocompleteCnpj(
  base: string,
  obter?: (url: string, init: RequestInit) => Promise<Response>,
) {
  return createLookup(base, obter);
}

export interface OpcoesCnpj {
  /** Origem dos assets C5. O padrão usa a base pública. */
  url?: string;
  urlInativos?: string;
  fetch?: typeof globalThis.fetch;
}

/** Consulta o cadastro de um estabelecimento ativo por CNPJ exato. */
export function criarClienteCnpj(opcoes: OpcoesCnpj = {}) {
  const buscarCnpj = createLookup(
    opcoes.url ?? "https://ativos.cnpjs.workers.dev",
    opcoes.fetch,
    53,
  );
  const buscarCnpjInativo = createLookup(
    opcoes.urlInativos ?? "https://inativos.cnpjs.workers.dev",
    opcoes.fetch,
    54,
  ) as (id: string) => Promise<CadastroInativo | null>;
  const buscarCnpjCompleto = async (
    id: string,
  ): Promise<CadastroAtivo | CadastroInativo | null> =>
    await buscarCnpj(id) ?? buscarCnpjInativo(id);
  return { buscarCnpj, buscarCnpjInativo, buscarCnpjCompleto };
}
