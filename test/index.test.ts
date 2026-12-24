import { expect, test } from "bun:test";
import { criarAutocompleteCnpj, criarClienteCnpj } from "../src/index";

function asset(file = 0, order = 1) {
  const main = order === 1;
  const payload = "ABC0000001234a@b.comxyz11012345672187654321";
  const b = Buffer.alloc(633 + (main ? 0 : 5) + 26 + payload.length);
  b.write("C5");
  b.writeUInt16LE(file, 2);

  b.writeUInt16LE(2, 4);
  b.writeUInt16LE(main ? 2 : 1, 6);
  b[8] = main ? 3 : 1;
  if (!main) b.writeUIntLE(order, 633, 5);
  const start = main ? 633 : 638;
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
  expect(await get("000200000001")).toMatchObject({
    razao_social: "00.020.000 BC",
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
  expect(await get("000400000001")).toBeNull();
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
  expect(await get("000200000002")).toBeNull();
  const o = parseInt("E08G", 36);
  const alpha = criarAutocompleteCnpj(
    "",
    async () => response(asset(7919 * (o - 1) % 20000, o)),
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
      expect(url).toBe("https://ativos.cnpjs.workers.dev/000/00.bin");
      return response(asset());
    },
  });
  expect(await buscarCnpj("00000000000191")).toMatchObject({
    razao_social: "A",
  });
});

test("last file and last bitmap position", async () => {
  const get = criarAutocompleteCnpj("", async (url) => {
    expect(url).toBe("/199/99.bin");
    const b = asset(19999);
    b[8] = 1;
    b[632] = 1 << 7; // Q = 4999
    return response(b);
  });
  expect(await get("000199990001")).toMatchObject({ razao_social: "A" });
  expect(await get("999999990001")).toMatchObject({
    razao_social: "99.999.999 BC",
  });
});

test("C5 rejects unknown email domains and old C3 files", async () => {
  for (const pos of [1, 633 + 25]) {
    const b = asset();
    b[pos] = pos === 1 ? 51 : 255;
    await expect(
      criarAutocompleteCnpj("", async () => response(b))("000200000001"),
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
    b[633 + 4] = index;
    expect(await get("00000000000191")).toMatchObject({ simples, mei });
  }
  b[633 + 4] = 5;
  await expect(get("00000000000191")).rejects.toThrow();
});

test("C5 keeps stable domain IDs and reconstructs the nature check digit", async () => {
  const b = asset();
  const get = criarAutocompleteCnpj("", async () => response(b));
  b[633 + 5] = 128 + 8 + 2;
  b[633 + 7] = 206;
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
    b[633 + 25] = 224 + i;
    expect(await get("000200000001")).toMatchObject({
      email: "xyz@" + domain,
      porte: "01",
      natureza_juridica: "2062",
    });
  }
});

test("C6 reads status, reason and date and falls back only after a miss", async () => {
  const original = asset();
  const start = 633 + 26;
  const data = Buffer.concat([
    original.subarray(0, start),
    Buffer.from([0, 65, 1, 255, 0, 255]),
    original.subarray(start),
  ]);
  data.write("C6");
  const calls: string[] = [];
  const client = criarClienteCnpj({
    fetch: async (url) => {
      calls.push(String(url));
      if (String(url).includes("//inativos.")) return response(data);
      const active = asset();
      active[8] = 2;
      return response(active);
    },
  });
  expect(await client.buscarCnpjCompleto("00000000000191")).toMatchObject({
    situacao_cadastral: "01",
    motivo_situacao_cadastral: "16",
    data_situacao_cadastral: "1891-10-24",
  });
  expect(calls.length).toBe(2);
  expect(await client.buscarCnpjInativo("000200000001")).toMatchObject({
    situacao_cadastral: "08",
    motivo_situacao_cadastral: "11",
    data_situacao_cadastral: null,
  });
  data[633 + 26] = 66;
  await expect(client.buscarCnpjInativo("00000000000191")).rejects.toThrow();
});

test("bitmaps de ordem 0001 consultam um byte e validam os DVs", async () => {
  const urls: string[] = [];
  const api = criarClienteCnpj({
    urlBitmaps: "https://teste/",
    fetch: async (url, init) => {
      urls.push(String(url));
      expect(new Headers(init?.headers).get("Range")).toBe("bytes=1-1");
      return new Response(new Uint8Array([2]), { status: 206 });
    },
  });
  expect(await api.existeCnpjAtivo("000000090001")).toBe(true);
  expect(await api.existeCnpjInativo("000000080001")).toBe(false);
  expect(await api.existeCnpjAtivo("00000009000101")).toBe(false);
  expect(urls).toEqual(["https://teste/ativas.bitmap", "https://teste/inativas.bitmap"]);
});

test("não interpreta arquivo inteiro como um byte", async () => {
  const api = criarClienteCnpj({ fetch: async () => new Response("x") });
  await expect(api.existeCnpjAtivo("000000090001")).rejects.toThrow();
});

test("filiais usam ordem decimal, diretório e sufixo sem os DVs", async () => {
  const chamadas: string[] = [];
  const api = criarClienteCnpj({
    fetch: async (url, init) => {
      const range = new Headers(init?.headers).get("Range");
      chamadas.push(String(url).split("/").pop() + " " + range);
      const dir = Buffer.alloc(8);
      dir.writeUInt32LE(400004, 0);
      dir.writeUInt32LE(String(url).endsWith("/inativas-filiais.bin") ? 400004 : 400007, 4);
      return new Response(range === "bytes=4-11" ? dir : Uint8Array.of(10, 0, 0), { status: 206 });
    },
  });
  expect(await api.existeCnpjAtivo("000010000010")).toBe(true);
  expect(await api.existeCnpjInativo("000010000010")).toBe(false);
  expect(chamadas).toEqual([
    "ativas-filiais.bin bytes=4-11",
    "ativas-filiais.bin bytes=400004-400006",
    "inativas-filiais.bin bytes=4-11",
  ]);
});
