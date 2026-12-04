#!/usr/bin/env node
/**
 * Serves build-e2e/ on 127.0.0.1 for the Playwright smoke suite (GLO-126).
 * Static files when they exist, index.html for every other path (SPA
 * routing, like Vercel's rewrite). No dependencies.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { PORT, BUILD_DIR } = require("./config");

const ROOT = path.resolve(__dirname, "..", BUILD_DIR);
const INDEX = path.join(ROOT, "index.html");

if (!fs.existsSync(INDEX)) {
	console.error(`${INDEX} not found. Run \`npm run test:e2e:build\` first.`);
	process.exit(1);
}

const TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "application/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".ico": "image/x-icon",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".txt": "text/plain; charset=utf-8",
	".xml": "application/xml; charset=utf-8",
};

http
	.createServer((req, res) => {
		const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
		const filePath = path.join(ROOT, urlPath);
		const isFile = filePath.startsWith(ROOT) && fs.existsSync(filePath) && fs.statSync(filePath).isFile();
		const target = isFile ? filePath : INDEX;
		res.writeHead(200, { "Content-Type": TYPES[path.extname(target).toLowerCase()] || "application/octet-stream" });
		fs.createReadStream(target).pipe(res);
	})
	.listen(PORT, "127.0.0.1", () => console.log(`e2e server on http://127.0.0.1:${PORT}`));
