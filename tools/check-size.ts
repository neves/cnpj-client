const js = await Bun.file("dist/index.min.js").bytes();
const compressed = Bun.gzipSync(js, { level: 9 }).length;
console.log(`ESM minificado: ${js.length} bytes, GZIP: ${compressed} bytes`);
if (compressed > 3200) throw Error("Bundle acima de 3.200 bytes em GZIP");
