import { mkdir, copyFile } from "node:fs/promises";

const [dir = ".pages", bundle = "index.min.js"] = Bun.argv.slice(2);
const now = new Date();
const local = now.toLocaleString("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});
const html = (await Bun.file("site/index.html").text())
  .replace("./index.min.js", "./" + bundle)
  .replace("{{buildISO}}", now.toISOString())
  .replace("{{buildTime}}", local);
await mkdir(dir, { recursive: true });
await copyFile("site/favicon.ico", dir + "/favicon.ico");
await copyFile("dist/index.min.js", dir + "/" + bundle);
await Bun.write(dir + "/index.html", html);
