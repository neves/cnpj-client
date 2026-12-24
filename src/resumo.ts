import { scan } from "./pages.mjs";
import { validar } from "./chave.js";
import { cadastro, date } from "./campos.js";

export interface Competencia {
  layout: [number, number, number, number, number];
  size: number;
  dict: Uint8Array;
}
export interface OpcoesResumo {
  indice: string | URL | Blob;
  competencia?: Competencia;
  fetch?: typeof globalThis.fetch;
}
export type ResumoCnpj =
  | {
      situacao_cadastral: string;
      motivo_situacao_cadastral: string;
      data_situacao_cadastral: string | null;
    }
  | (ReturnType<typeof cadastro> & {
      situacao_cadastral: "02";
      data_abertura: string | null;
      cnae_principal: string;
      cep: string | null;
      telefone_1: string | null;
      telefone_2: string | null;
    });

function numero(n: number, width: number) {
  return n ? String(n).padStart(width, "0") : null;
}
async function pagina(
  { indice, fetch: obter = fetch }: OpcoesResumo,
  start: number,
  size: number,
) {
  if (indice instanceof Blob) {
    if (indice.size !== size)
      throw RangeError("Tamanho incompatível com a competência");
    return new Uint8Array(
      await indice.slice(start, start + 1024).arrayBuffer(),
    );
  }
  const range = start + "-" + (start + 1023);
  const res = await obter(indice, {
    redirect: "error",
    headers: { Range: "bytes=" + range },
  });
  const h = res.headers.get("Content-Range");
  if (res.status !== 206 || (h && h !== "bytes " + range + "/" + size)) {
    await res.body?.cancel();
    throw Error("Intervalo inválido no índice de CNPJ");
  }
  return new Uint8Array(await res.arrayBuffer());
}

export function criarResumoCnpj(opcoes: OpcoesResumo) {
  let leitor: ReturnType<typeof scan> | undefined;
  return async function buscarResumoCnpj(
    input: string,
  ): Promise<ResumoCnpj | null> {
    const chave = validar(input);
    if (!chave) return null;
    const { id, root, order } = chave;
    const mes = opcoes.competencia ?? (await import("./2026-12.js")).default;
    leitor ??= scan(mes);
    const [, N, M] = mes.layout;
    const key = (+id.slice(8, 12) || 10000 + order) - 2,
      branch = key >= 0;
    const i = branch ? (root + 7919 * ((key >> 1) + 1)) % M : root % N;
    const bytes = await pagina(
      opcoes,
      (i + (branch ? N + 1 : 0)) * 512,
      mes.size,
    );
    let resultado: ResumoCnpj | null = null;
    leitor(bytes, i, branch, (r, k, row) => {
      if (r !== root || k !== key || !row) return;
      if (row.length === 2) {
        const par = String(row[0]).padStart(4, "0");
        resultado = {
          situacao_cadastral: par.slice(0, 2),
          motivo_situacao_cadastral: par.slice(2),
          data_situacao_cadastral: date(row[1]),
        };
      } else {
        const [, dia, flags, cnae, cep, tel1, tel2] = row;
        resultado = {
          situacao_cadastral: "02",
          ...cadastro(flags, flags >> 7),
          data_abertura: date(dia),
          cnae_principal: String(cnae).padStart(7, "0"),
          cep: numero(cep, 8),
          telefone_1: numero(tel1, 10),
          telefone_2: numero(tel2, 10),
        };
      }
    });
    return resultado;
  };
}
