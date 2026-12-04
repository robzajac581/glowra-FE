// Playwright smoke suite (GLO-126). See "End-to-end smoke tests" in README.md.
const { defineConfig, devices } = require("@playwright/test");
const { BASE_URL } = require("./e2e/config");

module.exports = defineConfig({
	testDir: "./e2e",
	timeout: 30_000,
	expect: { timeout: 10_000 },
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
	use: {
		baseURL: BASE_URL,
		trace: "retain-on-failure",
		// No geolocation permission: the app falls back to its default location.
		permissions: [],
	},
	projects: [{ name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: "node e2e/serve.js",
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
		timeout: 30_000,
	},
});
