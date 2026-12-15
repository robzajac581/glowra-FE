/**
 * GET /api/clinic-exists?id=N (GLO-135): { clinicId, exists }.
 *
 * middleware.js asks this only for clinics that are NOT in the indexable
 * list, to tell a thin clinic (exists: noindex) from a missing one (404).
 * Reads GET {REACT_APP_API_URL}/api/clinics/:id, which is DB only (no Google
 * call). CDN-cached for an hour; an API failure is a 503 that is not cached.
 */
const { handleClinicExists } = require("../server/seoIndex");
const { API_BASE_URL, UPSTREAM_TIMEOUT_MS, send } = require("./_send");

module.exports = async (req, res) => {
	const id = new URL(req.url, "http://localhost").searchParams.get("id");
	const result = await handleClinicExists({
		apiBaseUrl: API_BASE_URL,
		fetchImpl: fetch,
		clinicId: id,
		timeoutMs: UPSTREAM_TIMEOUT_MS,
	});
	if (result.status >= 500) console.error(`clinic-exists ${id}: ${result.body}`);
	send(res, result);
};
