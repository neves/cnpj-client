import { gzipSync } from "node:zlib";
for (const name of [
  "index",
  "autocomplete",
  "existencia",
  "resumo",
  "validacao",
  "2026-12",
]) {
  const result = await Bun.build({
    entrypoints: ["src/" + name + ".ts"],
    format: "esm",
    target: "browser",
    minify: true,
    plugins: [
      {
        name: "features",
        setup(build) {
          build.onResolve(
            { filter: /^\.\/(autocomplete|existencia|resumo|2026-12)\.js$/ },
            ({ path }) => ({ path, external: true }),
          );
        },
      },
    ],
  });
  const bytes = Buffer.from(await result.outputs[0].arrayBuffer());
  await Bun.write("dist/" + name + ".js", bytes);
  console.log(
    name,
    bytes.length,
    "bytes, gzip",
    gzipSync(bytes, { level: 9 }).length,
  );
  if (name === "index") await Bun.write("dist/index.min.js", bytes);
}
