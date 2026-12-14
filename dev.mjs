import http from "node:http";
import { readFile } from "node:fs/promises";
import handler from "./netlify/functions/jobs.mjs";
http
  .createServer(async (req, res) => {
    try {
      if (req.url.split("?")[0] === "/.netlify/functions/jobs") {
        const r = await handler(
          new Request("http://localhost" + req.url, { method: req.method }),
        );
        res.writeHead(r.status, Object.fromEntries(r.headers));
        res.end(Buffer.from(await r.arrayBuffer()));
        return;
      }
      const file = req.url === "/" ? "index.html" : req.url.slice(1);
      if (!/^[\w.-]+$/.test(file)) throw Error();
      const data = await readFile("dist/" + file);
      res.setHeader(
        "Content-Type",
        {
          js: "text/javascript",
          mjs: "text/javascript",
          html: "text/html",
          css: "text/css",
          woff2: "font/woff2",
          wasm: "application/wasm",
          svg: "image/svg+xml",
        }[file.split(".").pop()] || "text/plain",
      );
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(8787, "127.0.0.1", () => console.log("http://127.0.0.1:8787"));
