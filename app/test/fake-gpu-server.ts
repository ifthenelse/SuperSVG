// Serves the fake GPU on the address in wrangler.jsonc, for `npm run dev`.
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { fakeGpu } from "./fake-gpu.ts";

createServer(async (incoming, outgoing) => {
  const { method = "GET", url = "/" } = incoming;
  const response = await fakeGpu({ method, url: `http://fake${url}`, json: async () => JSON.parse(await text(incoming)) });
  outgoing.writeHead(response.status, { "Content-Type": "application/json" }).end(await response.text());
}).listen(8799);
