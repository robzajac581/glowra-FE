/**
 * GET /sitemap.xml -> /api/sitemap (GLO-135, routed in vercel.json).
 *
 * Built at request time: the core + blog entries written at build
 * (/sitemap-base.json, by scripts/generate-sitemap.js) plus every clinic in
 * the live /api/clinic-index, the same list middleware.js uses to decide
 * noindex. CDN-cached for an hour. If either input is unavailable: 503 +
 * Retry-After, never a partial sitemap.
 */
const { handleSitemap } = require("../server/seoIndex");
const { UPSTREAM_TIMEOUT_MS, send } = require("./_send");

// /api/clinic-index may itself wait UPSTREAM_TIMEOUT_MS for the search API.
const SELF_TIMEOUT_MS = UPSTREAM_TIMEOUT_MS + 1500;

module.exports = async (req, res) => {
	const host = req.headers["x-forwarded-host"] || req.headers.host;
	const proto = req.headers["x-forwarded-proto"] || "https";
	// The cookie is passed on only so preview deployments behind Vercel
	// Authentication can read their own files (same-origin either way).
	const headers = req.headers.cookie ? { Cookie: req.headers.cookie } : {};
	const result = await handleSitemap({
		origin: `${proto}://${host}`,
		fetchImpl: fetch,
		headers,
		timeoutMs: SELF_TIMEOUT_MS,
	});
	if (result.status !== 200) console.error(`sitemap: ${result.body}`);
	send(res, result);
};
