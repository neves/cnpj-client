await Bun.write(".cdn/client.js", Bun.file("dist/index.min.js"));
await Bun.write(".cdn/_headers", `/client.js
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=0, must-revalidate
  Content-Type: text/javascript; charset=utf-8
`);
