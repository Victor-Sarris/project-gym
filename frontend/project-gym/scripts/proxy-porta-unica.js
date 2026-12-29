// Junta o app (Expo) e a API (Django) numa porta só: http://127.0.0.1:8090
// Útil para testar a versão web em navegadores que bloqueiam chamadas entre portas locais.
// Uso: testar-web-porta-unica.bat (na pasta raiz do projeto)
const http = require("http");

const API = { host: "127.0.0.1", port: 8000 }; // Django
const APP = { host: "127.0.0.1", port: Number(process.env.APP_PORT || 8082) }; // Expo

http
  .createServer((req, res) => {
    const target = /^\/(api|media|admin|static)\//.test(req.url) ? API : APP;
    const proxied = http.request(
      { ...target, path: req.url, method: req.method, headers: req.headers },
      (upstream) => {
        res.writeHead(upstream.statusCode || 502, upstream.headers);
        upstream.pipe(res);
      },
    );
    proxied.on("error", (error) => {
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`Proxy: não consegui falar com ${target.host}:${target.port} (${error.message})`);
    });
    req.pipe(proxied);
  })
  .listen(8090, "127.0.0.1", () => console.log("Abra http://127.0.0.1:8090"));
