const http = require("http");
const fs = require("fs");
const path = require("path");

const GYOKER = path.join(__dirname, "..", "frontend");
const PORT = 5173;
const TIPUSOK = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

http
  .createServer((req, res) => {
    let utvonal = decodeURIComponent(req.url.split("?")[0]);
    if (utvonal === "/") utvonal = "/index.html";
    const fajl = path.normalize(path.join(GYOKER, utvonal));
    if (!fajl.startsWith(GYOKER)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(fajl, (hiba, tartalom) => {
      if (hiba) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nem talalhato");
        return;
      }
      res.writeHead(200, {
        "Content-Type": TIPUSOK[path.extname(fajl)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(tartalom);
    });
  })
  .listen(PORT, () => console.log(`Felulet: http://localhost:${PORT}`));
