/**
 * GET /api/clinic-index (GLO-135): the live list of indexable clinic pages,
 * { generatedAt, count, clinics: { [id]: { path, lastmod } } }.
 *
 * One read of GET {REACT_APP_API_URL}/api/clinics/indexable (DB only, no
 * Google call), filtered with the shared complete-data rule. The response is
 * CDN-cached for an hour (s-maxage), so the search API sees about one request
 * per hour per region. middleware.js and api/sitemap.js both read this.
 * If the API is down: 503 + Retry-After, never cached.
 */
const { handleClinicIndex } = require("../server/seoIndex");
const { API_BASE_URL, UPSTREAM_TIMEOUT_MS, send } = require("./_send");

module.exports = async (req, res) => {
	const result = await handleClinicIndex({
		apiBaseUrl: API_BASE_URL,
		fetchImpl: fetch,
		timeoutMs: UPSTREAM_TIMEOUT_MS,
	});
	if (result.status !== 200) console.error(`clinic-index: ${result.body}`);
	send(res, result);
};
