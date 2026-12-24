import type { OpcoesCnpj as Bases } from "./autocomplete.js";
import type { OpcoesResumo } from "./resumo.js";
export type { CadastroAtivo, CadastroInativo } from "./autocomplete.js";
export type { Competencia, ResumoCnpj, OpcoesResumo } from "./resumo.js";
export { validarCnpj } from "./validacao.js";

export interface OpcoesCnpj extends Bases {
  indice?: OpcoesResumo["indice"];
  competencia?: OpcoesResumo["competencia"];
}

type Autocomplete = typeof import("./autocomplete.js");
type Resumo = typeof import("./resumo.js");

export const criarAutocompleteCnpj: Autocomplete["criarAutocompleteCnpj"] = (
  ...args
) => {
  let buscar: ReturnType<Autocomplete["criarAutocompleteCnpj"]> | undefined;
  return async (id) => {
    const mod = await import("./autocomplete.js");
    return (buscar ??= mod.criarAutocompleteCnpj(...args))(id);
  };
};

export const criarResumoCnpj: Resumo["criarResumoCnpj"] = (opcoes) => {
  let buscar: ReturnType<Resumo["criarResumoCnpj"]> | undefined;
  return async (id) => {
    const mod = await import("./resumo.js");
    return (buscar ??= mod.criarResumoCnpj(opcoes))(id);
  };
};

export function criarClienteCnpj(opcoes: OpcoesCnpj = {}) {
  let bases: ReturnType<Autocomplete["criarClienteCnpj"]> | undefined;
  const carregar = async () => {
    const mod = await import("./autocomplete.js");
    return (bases ??= mod.criarClienteCnpj(opcoes));
  };
  const resumo = criarResumoCnpj({
    ...opcoes,
    indice: opcoes.indice ?? "https://r2.cnpj.dpdns.org/2026-12/cnpj.bin",
  });
  return {
    buscarCnpj: async (id: string) => (await carregar()).buscarCnpj(id),
    buscarCnpjInativo: async (id: string) =>
      (await carregar()).buscarCnpjInativo(id),
    buscarCnpjCompleto: async (id: string) =>
      (await carregar()).buscarCnpjCompleto(id),
    async buscarResumoCnpj(id: string) {
      return resumo(id);
    },
  };
}
