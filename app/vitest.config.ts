import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { fakeGpu } from "./test/fake-gpu.ts";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: { TEST_MIGRATIONS: await readD1Migrations("./migrations") },
        queueConsumers: { "supersvg-conversions": { maxBatchSize: 1, maxBatchTimeout: 0, maxRetries: 2, retryDelay: 0 } },
        outboundService: fakeGpu,
      },
    })),
  ],
  test: { include: ["test/**/*.test.ts"], testTimeout: 15_000, sequence: { concurrent: true } },
});
