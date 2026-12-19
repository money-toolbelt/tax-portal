// End-to-end tests of the built site on a phone: an iPhone (WebKit) and a
// Pixel (Chromium), against `vite preview` of a build with a test client ID.
// Google's sign-in and Drive's API are answered by the tests themselves
// (e2e/google.ts); nothing leaves the machine.

import { defineConfig, devices } from "@playwright/test";

export const CLIENT_ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
const PORT = 4173;

export default defineConfig({
  testDir: "e2e",
  outputDir: "target/e2e/results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { outputFolder: "target/e2e/report", open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/tax-portal/`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "iPhone", use: { ...devices["iPhone 14"] } },
    { name: "Pixel", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx vite build --outDir target/e2e/site && npx vite preview --outDir target/e2e/site --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/tax-portal/`,
    env: { GOOGLE_WEB_CLIENT_ID: CLIENT_ID },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
