// Import the verified range decoder and the monthly data at release time.
import { resolve } from "node:path";
const lab = resolve(Bun.argv[2] ?? "../cnpj/lab/range-cep");
const build = await Bun.build({
  entrypoints: [lab + "/decoder.mjs"],
  target: "browser",
});
const source = (await build.outputs[0].text()).replace(/^\/\/ .*\.mjs$/gm, "");
await Bun.write(
  "src/pages.mjs",
  "// Gerado por tools/sync-indice.ts a partir de lab/range-cep/decoder.mjs.\n" +
    source.trim() +
    "\n",
);
const { version, roots, branches, width, split, size, dict } = await Bun.file(
  lab + "/months/2026-12.json",
).json();
await Bun.write(
  "src/2026-12.ts",
  `// Gerado por tools/sync-indice.ts.
import type { Competencia } from "./resumo.js";
const mes: Competencia = {
  layout: [${[version, roots, branches, width, split].join(", ")}],
  size: ${size},
  dict: Uint8Array.from(atob("${dict}"), c => c.charCodeAt(0)),
};
export default mes;
`,
);
