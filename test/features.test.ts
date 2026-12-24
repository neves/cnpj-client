import { expect, test } from "bun:test";
import { criarClienteCnpj, criarResumoCnpj, validarCnpj } from "../src/index";
import mes from "../src/2026-12";

test("validação exige os DVs, consulta aceita a chave numérica de 12 dígitos", async () => {
  expect(validarCnpj("00.000.000/0001-91")).toBe(true);
  for (const input of [
    "00000000000192",
    "000000000001",
    "00000000000000",
    "lixo",
  ])
    expect(validarCnpj(input)).toBe(false);
  const api = criarClienteCnpj();
  await expect(api.buscarResumoCnpj("00000000000191")).rejects.toThrow(
    "indice",
  );
});

test("consulta resumida usa só a página solicitada e respeita fetch", async () => {
  let calls = 0;
  const api = criarClienteCnpj({
    indice: "https://example.test/pages.bin",
    fetch: async (url, init) => {
      calls++;
      expect(url).toBe("https://example.test/pages.bin");
      expect(new Headers(init?.headers).get("Range")).toBe("bytes=0-1023");
      return new Response(new Uint8Array(1024), {
        status: 206,
        headers: { "Content-Range": "bytes 0-1023/426369024" },
      });
    },
  });
  expect(await api.buscarResumoCnpj("00000000000192")).toBeNull();
  expect(calls).toBe(0);
  expect(await api.buscarResumoCnpj("00.000.000/0001-91")).toBeNull();
  expect(await api.buscarResumoCnpj("000000000001")).toBeNull();
  expect(calls).toBe(2);
});

test("índice local e rejeição de resposta inválida", async () => {
  const local = criarResumoCnpj({
    indice: new Blob([new Uint8Array(1024)]),
    competencia: { ...mes, size: 1024 },
  });
  expect(await local("00000000000191")).toBeNull();
  const bad = criarResumoCnpj({
    indice: "pages.bin",
    fetch: async () => new Response("ignored"),
  });
  await expect(bad("00000000000191")).rejects.toThrow("Intervalo");
});
