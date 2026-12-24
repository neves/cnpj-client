import { mkdir, copyFile } from "node:fs/promises";

const [dir = ".pages", bundle = "index.min.js"] = Bun.argv.slice(2);
const now = new Date();
const local = now.toLocaleString("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});
let html = (await Bun.file("site/index.html").text())
  .replace("./index.min.js", "./" + bundle)
  .replace("{{buildISO}}", now.toISOString())
  .replace("{{buildTime}}", local);
const counts = await Promise.all(
  Array.from(html.matchAll(/{{count:([a-z]+)}}/g), async ([token, name]) => {
    const file = name + ".json";
    const source = Bun.argv[2]
      ? Bun.file(dir + "/" + file)
      : await fetch("https://autocomplete.cnpjs.workers.dev/" + file);
    if (source instanceof Response && !source.ok) throw Error(file + ": " + source.status);
    const count = Object.keys(await source.json()).length;
    return [token, count.toLocaleString("pt-BR")] as const;
  }),
);
for (const [token, count] of counts) html = html.replace(token, count);
await mkdir(dir, { recursive: true });
await copyFile("site/favicon.ico", dir + "/favicon.ico");
for (const name of ["autocomplete", "existencia", "resumo", "validacao", "2026-12"]) {
  await copyFile("dist/" + name + ".js", dir + "/" + name + ".js");
}
await copyFile("dist/index.min.js", dir + "/" + bundle);
await Bun.write(dir + "/index.html", html);
