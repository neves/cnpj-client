import { expect, test } from "bun:test";
import { criarAutocompleteCnpj } from "../src/index";

function asset(file = 0, order = 1) {
  const main = order === 1;
  const payload = "ABC0000001234a@b.comxyz11012345672187654321";
  const b = Buffer.alloc(637 + (main ? 0 : 5) + 26 + payload.length);
  b.write("C5");
  b.writeUInt16LE(file, 2);

  b.writeUInt16LE(2, 4);
  b.writeUInt16LE(main ? 2 : 1, 6);
  b[8] = main ? 3 : 1;
  if (!main) b.writeUIntLE(order, 637, 5);
  const start = main ? 637 : 642;
  // Two rows, dates 1 and 0 (modulo 65536), second row has the CNPJ prefix.
  b.set([
    1,
    255,
    0,
    255,
    4,
    128 + 64 + (main ? 0 : 32) + 24 + 2,
    0,
    255,
    0,
    127,
    0,
    150,
    0,
    152,
    1,
    2,
    0,
    0,
    1,
    1,
    0,
    0,
    64 + 7,
    3,
    0,
    32 + 64 + 128 + 9,
  ], start);
  b.write(payload, start + 26);
  return b;
}
const response = (b: Buffer) => new Response(Bun.gzipSync(b));
test("hierarchical GET, exact bitmap lookup and differential fields", async () => {
  let calls = 0;
  const get = criarAutocompleteCnpj("/base/", async (url, init) => {
    expect(url).toBe("/base/000/00.bin");
    expect(init).toEqual({ redirect: "error" });
    calls++;
    return response(asset());
  });
  expect(await get("00.000.000/0001-91")).toMatchObject({
    razao_social: "A",
    data_abertura: "1891-10-24",
    simples: null,
    mei: null,
    cep: null,
    numero: "3",
    email: "a@b.com",
    telefone_1: null,
    telefone_2: null,
  });
  expect(await get("000199000001")).toMatchObject({
    razao_social: "00.019.900 BC",
    data_abertura: "1891-10-23",
    porte: "05",
    natureza_juridica: "8885",
    cnae_principal: "9999999",
    simples: true,
    mei: false,
    cep: "00000012",
    numero: "4",
    email: "xyz@maismei.com.br",
    telefone_1: "1101234567",
    telefone_2: "2187654321",
  });
  expect(await get("000398000001")).toBeNull();
  expect(calls).toBe(3);
  expect(await get("00000000000190")).toBeNull();
  expect(await get("000000000000")).toBeNull();
  await expect(get("invalid")).rejects.toThrow();
  expect(calls).toBe(3);
});
test("exception keys match order and quotient, including letters", async () => {
  const get = criarAutocompleteCnpj("", async (url) => {
    expect(url).toBe("/079/19.bin");
    return response(asset(7919, 2));
  });
  expect(await get("00000000000272")).toMatchObject({
    matriz_filial: "2",
    razao_social: "00.000.000 BC",
  });
  expect(await get("000199000002")).toBeNull();
  const o = parseInt("E08G", 36);
  const alpha = criarAutocompleteCnpj(
    "",
    async () => response(asset(7919 * (o - 1) % 19900, o)),
  );
  expect(await alpha("00000000E08G12")).not.toBeNull();
});
test("transport errors, corrupt data, wrong partition and wrong version throw", async () => {
  const wrong = asset();
  wrong[1] ^= 1;
  for (
    const res of [
      new Response("bad", { status: 404 }),
      new Response("bad"),
      response(asset(1)),
      response(wrong),
      response(asset().subarray(0, -1)),
    ]
  ) {
    await expect(criarAutocompleteCnpj("", async () => res)("00000000000191"))
      .rejects.toThrow();
  }
});

import { criarClienteCnpj } from "../src/index";
test("public endpoint and custom fetch", async () => {
  const { buscarCnpj } = criarClienteCnpj({
    fetch: async (url) => {
      expect(url).toBe("https://autocomplete.cnpjs.workers.dev/000/00.bin");
      return response(asset());
    },
  });
  expect(await buscarCnpj("00000000000191")).toMatchObject({
    razao_social: "A",
  });
});

test("last file and last bitmap position", async () => {
  const get = criarAutocompleteCnpj("", async (url) => {
    if (url === "/198/99.bin") return response(asset(19899));
    expect(url).toBe("/024/99.bin");
    const b = asset(2499);
    b[8] = 1;
    b[636] = 1 << 1; // Q = 5025
    return response(b);
  });
  expect(await get("000198990001")).toMatchObject({ razao_social: "A" });
  expect(await get("999999990001")).toMatchObject({
    razao_social: "99.999.999 BC",
  });
});

test("C5 rejects unknown email domains and old C3 files", async () => {
  for (const pos of [1, 637 + 25]) {
    const b = asset();
    b[pos] = pos === 1 ? 51 : 255;
    await expect(
      criarAutocompleteCnpj("", async () => response(b))("000199000001"),
    ).rejects.toThrow();
  }
});

test("C5 preserves all five combinations of Simples and MEI", async () => {
  const b = asset();
  const get = criarAutocompleteCnpj("", async () => response(b));
  const states = [[false, false], [false, true], [true, false], [true, true], [
    null,
    null,
  ]];
  for (const [index, [simples, mei]] of states.entries()) {
    b[637 + 4] = index;
    expect(await get("00000000000191")).toMatchObject({ simples, mei });
  }
  b[637 + 4] = 5;
  await expect(get("00000000000191")).rejects.toThrow();
});

test("C5 keeps stable domain IDs and reconstructs the nature check digit", async () => {
  const b = asset();
  const get = criarAutocompleteCnpj("", async () => response(b));
  b[637 + 5] = 128 + 8 + 2;
  b[637 + 7] = 206;
  const domains = [
    "gmail.com",
    "hotmail.com",
    "yahoo.com.br",
    "outlook.com",
    "terra.com.br",
    "uol.com.br",
    "icloud.com",
    "bol.com.br",
    "contabilizei.com.br",
    "maismei.com.br",
  ];
  for (const [i, domain] of domains.entries()) {
    b[637 + 25] = 224 + i;
    expect(await get("000199000001")).toMatchObject({
      email: "xyz@" + domain,
      porte: "01",
      natureza_juridica: "2062",
    });
  }
});
