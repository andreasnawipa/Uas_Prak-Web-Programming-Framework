import { defineConfig } from "@playwright/test";

/**
 * E2E memakai API Go dan PostgreSQL sungguhan.
 * Sebelum menjalankan: `docker compose up -d --build` di folder utama, lalu `npm run test:e2e`.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    launchOptions: process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME } : {},
    trace: "retain-on-failure",
  },
});
