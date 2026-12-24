// Run after building. Observe the actual ESM loads in an isolated Node process.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const loaded = [];
const dist = new URL("../dist/", import.meta.url).href;
registerHooks({
  load(url, context, next) {
    if (url.startsWith(dist)) loaded.push(url.slice(dist.length));
    return next(url, context);
  },
});
function check(...names) {
  assert.deepEqual(loaded.splice(0), names);
}
const id = "00.000.000/0001-91";
const { validarCnpj } = await import("cnpj-client/validacao");
assert(validarCnpj(id));
check("validacao.js");

const { criarClienteCnpj } = await import("cnpj-client");
const api = criarClienteCnpj({
  indice: "https://example.test/cnpj.bin",
  fetch: async () => {
    return new Response(new Uint8Array(1024), { status: 206 });
  },
});
check("index.js");
assert.equal(await api.buscarResumoCnpj(id), null);
check("resumo.js", "2026-12.js");
assert.equal(await api.buscarResumoCnpj(id), null);
check();
assert.equal(await api.buscarCnpj("00000000000192"), null);
check("autocomplete.js");
console.log("Importações sob demanda verificadas.");
