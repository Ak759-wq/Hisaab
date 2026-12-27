import express from "express";
import { Readable } from "node:stream";
import api from "./api/[action].mjs";
const app = express();
app.all("/api/:action", async (req, res) => {
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  const request = new Request("http://localhost" + req.originalUrl, {
    method: req.method,
    headers: req.headers,
    signal: controller.signal,
    ...(["GET", "HEAD"].includes(req.method)
      ? {}
      : { body: Readable.toWeb(req), duplex: "half" }),
  });
  const response = await api.fetch(request);
  res
    .status(response.status)
    .set(Object.fromEntries(response.headers))
    .send(Buffer.from(await response.arrayBuffer()));
});
app.use(express.static("dist"));
app.listen(process.env.PORT || 3000, "0.0.0.0");
