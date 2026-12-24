import { validar } from "./chave.js";
import type { OpcoesCnpj } from "./autocomplete.js";
export interface OpcoesExistencia extends OpcoesCnpj {
  urlBitmaps?: string;
}
export function criarExistenciaCnpj(opcoes: OpcoesExistencia = {}) {
  async function ler(arquivo: string, inicio: number, tamanho: number) {
    const base = opcoes.urlBitmaps ?? "https://r2.cnpj.dpdns.org";
    const range = inicio + "-" + (inicio + tamanho - 1);
    const resposta = await (opcoes.fetch ?? fetch)(
      base.replace(/\/$/, "") + "/" + arquivo,
      { redirect: "error", headers: { Range: "bytes=" + range } },
    );
    const intervalo = resposta.headers.get("Content-Range");
    const prefixo = "bytes " + range + "/";
    if (
      resposta.status !== 206 ||
      (intervalo &&
        (!intervalo.startsWith(prefixo) ||
          (arquivo.endsWith(".bitmap") && intervalo !== prefixo + "12500000")))
    ) {
      await resposta.body?.cancel();
      throw Error("Intervalo inválido no índice de CNPJ");
    }
    const dados = new Uint8Array(await resposta.arrayBuffer());
    if (dados.length !== tamanho)
      throw Error("Resposta inválida no índice de CNPJ");
    return dados;
  }

  async function existe(input: string, inativa: boolean) {
    const chave = validar(input);
    if (!chave) return false;
    const { id, root, order } = chave;
    const nome = inativa ? "inativas" : "ativas";
    if (order === 1) {
      const [byte] = await ler(nome + ".bitmap", root >> 3, 1);
      return !!(byte & (1 << (root & 7)));
    }
    // Os índices compactos guardam apenas ordens numéricas.
    if (/[A-Z]/.test(id)) {
      const { criarClienteCnpj } = await import("./autocomplete.js");
      const { buscarCnpj, buscarCnpjInativo } = criarClienteCnpj(opcoes);
      return !!(await (inativa ? buscarCnpjInativo : buscarCnpj)(input));
    }

    const arquivo = nome + "-filiais.bin";
    const dir = new DataView(
      (await ler(arquivo, Math.floor(root / 1000) * 4, 8)).buffer,
    );
    const inicio = dir.getUint32(0, true);
    const fim = dir.getUint32(4, true);
    if (
      inicio < 400004 ||
      fim < inicio ||
      (inicio - 400004) % 3 ||
      (fim - inicio) % 3
    )
      throw Error("Diretório de filiais inválido");
    if (inicio === fim) return false;
    const dados = await ler(arquivo, inicio, fim - inicio);
    const alvo = +id.slice(5, 12);
    for (let i = 0; i < dados.length; i += 3) {
      const valor = dados[i] + dados[i + 1] * 256 + dados[i + 2] * 65536;
      if (valor >= alvo) return valor === alvo;
    }
    return false;
  }
  return {
    existeCnpjAtivo: (id: string) => existe(id, false),
    existeCnpjInativo: (id: string) => existe(id, true),
  };
}
