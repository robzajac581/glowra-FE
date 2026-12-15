/**
 * Server-side SEO index (GLO-135): which clinic pages are indexable, decided
 * from LIVE data with the shared complete-data rule, so the sitemap and the
 * clinic pages' noindex always agree.
 *
 * Used by:
 *   - api/clinic-index.js  builds the index from GET /api/clinics/indexable
 *   - api/sitemap.js       renders /sitemap.xml from that index
 *   - middleware.js        decides 200 / noindex / 301 / 404 / 503 per clinic page
 *
 * Pure: no network and no filesystem, so src/seo/serverSeoIndex.test.js can
 * test it under Jest. Callers pass in fetch and the data.
 *
 * The rule is NOT redefined here: indexableClinics() in scripts/lib/sitemap.js
 * applies isValidClinic + isCompleteDataClinic (src/seo/completeData.js), the
 * same predicate the build-time prerender uses.
 */

const { indexableClinics, toIsoDate, renderSitemapXml } = require("../scripts/lib/sitemap");
const { clinicPath, parseClinicId } = require("../src/seo/clinicSlug");

// Cached by the Vercel CDN for an hour; a stale copy is served for up to a
// day while it refreshes in the background, so a slow or sleeping API never
// blocks a page.
const CACHE_OK = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
const CACHE_NONE = "no-store";
const RETRY_AFTER_SECONDS = 120;

// ClinicID is a SQL int. A larger id cannot exist (and search-api answers it
// with a 500 or 400), so it is treated as "no id": a 404, not a lookup.
const MAX_CLINIC_ID = 2147483647;

/** The clinic id in a /clinic/:param segment, or null if none or out of range. */
const toLookupId = (param) => {
	const id = parseClinicId(String(param || ""));
	return id !== null && id <= MAX_CLINIC_ID ? id : null;
};

const trimSlash = (value) => String(value || "").trim().replace(/\/+$/, "");

/**
 * @param {object[]} clinics records from GET /api/clinics/indexable
 * @returns {{ [clinicId: string]: { path: string, lastmod: string|null } }}
 */
const buildClinicIndex = (clinics) => {
	const index = {};
	indexableClinics(clinics).forEach((clinic) => {
		index[String(clinic.clinicId)] = {
			path: clinicPath(clinic.clinicId, clinic.clinicName),
			lastmod: toIsoDate(clinic.updatedAt),
		};
	});
	return index;
};

/**
 * True for a well-formed { clinics: { id: { path } } } payload with at least
 * one clinic. An empty list is never trusted: it would noindex (and drop from
 * the sitemap) every clinic, so it counts as "unavailable" instead.
 */
const isClinicIndexPayload = (payload) =>
	Boolean(payload) &&
	typeof payload === "object" &&
	Boolean(payload.clinics) &&
	typeof payload.clinics === "object" &&
	!Array.isArray(payload.clinics) &&
	Object.keys(payload.clinics).length > 0;

const unavailable = (message) => ({
	status: 503,
	headers: {
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": CACHE_NONE,
		"Retry-After": String(RETRY_AFTER_SECONDS),
	},
	body: JSON.stringify({ error: message }),
});

const fetchJson = async (fetchImpl, url, { timeoutMs, headers } = {}) => {
	const response = await fetchImpl(url, {
		headers: Object.assign({ Accept: "application/json" }, headers || {}),
		signal: AbortSignal.timeout(timeoutMs || 10000),
	});
	return response;
};

/**
 * GET /api/clinic-index: { generatedAt, count, clinics: { id: { path, lastmod } } }
 *
 * @param {{ apiBaseUrl: string, fetchImpl: Function, timeoutMs?: number }} deps
 * @returns {Promise<{ status: number, headers: object, body: string }>}
 */
const handleClinicIndex = async ({ apiBaseUrl, fetchImpl, timeoutMs }) => {
	const endpoint = `${trimSlash(apiBaseUrl)}/api/clinics/indexable`;
	let data;
	try {
		const response = await fetchJson(fetchImpl, endpoint, { timeoutMs });
		if (!response.ok) return unavailable(`search API returned HTTP ${response.status}`);
		data = await response.json();
	} catch (error) {
		return unavailable(`search API unreachable (${error.name})`);
	}
	if (!data || !Array.isArray(data.clinics)) return unavailable("search API returned no clinics array");
	const clinics = buildClinicIndex(data.clinics);
	// Never publish an empty list: see isClinicIndexPayload.
	if (Object.keys(clinics).length === 0) return unavailable("search API returned no indexable clinics");
	return {
		status: 200,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": CACHE_OK },
		body: JSON.stringify({
			generatedAt: new Date().toISOString(),
			count: Object.keys(clinics).length,
			clinics,
		}),
	};
};

/**
 * GET /api/clinic-exists?id=N: { clinicId, exists } from GET /api/clinics/:id
 * (DB only, no Google call). 200 and 404 are cached for an hour; anything
 * else is a 503 that is never cached.
 */
const handleClinicExists = async ({ apiBaseUrl, fetchImpl, clinicId, timeoutMs }) => {
	const id = toLookupId(clinicId);
	if (id === null || String(id) !== String(clinicId)) {
		return {
			status: 400,
			headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": CACHE_NONE },
			body: JSON.stringify({ error: `id must be an integer from 1 to ${MAX_CLINIC_ID}` }),
		};
	}
	let response;
	try {
		response = await fetchJson(fetchImpl, `${trimSlash(apiBaseUrl)}/api/clinics/${id}`, { timeoutMs });
	} catch (error) {
		return unavailable(`search API unreachable (${error.name})`);
	}
	if (response.status !== 200 && response.status !== 404) {
		return unavailable(`search API returned HTTP ${response.status}`);
	}
	return {
		status: 200,
		headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": CACHE_OK },
		body: JSON.stringify({ clinicId: id, exists: response.status === 200 }),
	};
};

/**
 * The sitemap: the build-time core + blog entries, plus every clinic in the
 * live index. Nothing else decides which clinics are listed.
 *
 * @param {{ siteUrl: string, baseEntries: object[], index: object }} input
 * @returns {string} XML
 */
const buildSitemapXml = ({ siteUrl, baseEntries, index }) => {
	const base = trimSlash(siteUrl);
	const entries = (Array.isArray(baseEntries) ? baseEntries : []).filter(
		(e) => e && typeof e.loc === "string" && e.loc !== ""
	);
	Object.keys(index || {})
		.sort((a, b) => Number(a) - Number(b))
		.forEach((id) => {
			const clinic = index[id];
			if (!clinic || typeof clinic.path !== "string") return;
			entries.push({ loc: `${base}${clinic.path}`, lastmod: clinic.lastmod || null });
		});
	const seen = new Set();
	return renderSitemapXml(entries.filter((e) => (seen.has(e.loc) ? false : seen.add(e.loc))));
};

/**
 * GET /sitemap.xml (served by api/sitemap.js). Reads the build-time base
 * entries and the live clinic index from this same deployment, so it is the
 * very list the middleware uses for noindex.
 *
 * @param {{ origin: string, fetchImpl: Function, headers?: object, timeoutMs?: number }} deps
 */
const handleSitemap = async ({ origin, fetchImpl, headers, timeoutMs }) => {
	let base;
	let index;
	try {
		const [baseResponse, indexResponse] = await Promise.all([
			fetchJson(fetchImpl, `${trimSlash(origin)}/sitemap-base.json`, { timeoutMs, headers }),
			fetchJson(fetchImpl, `${trimSlash(origin)}/api/clinic-index`, { timeoutMs, headers }),
		]);
		if (!baseResponse.ok) return unavailable(`sitemap-base.json returned HTTP ${baseResponse.status}`);
		if (!indexResponse.ok) return unavailable(`clinic index returned HTTP ${indexResponse.status}`);
		base = await baseResponse.json();
		index = await indexResponse.json();
	} catch (error) {
		return unavailable(`sitemap inputs unavailable (${error.name})`);
	}
	if (!base || !Array.isArray(base.entries) || typeof base.siteUrl !== "string") {
		return unavailable("sitemap-base.json is malformed");
	}
	if (!isClinicIndexPayload(index)) return unavailable("clinic index is malformed");
	return {
		status: 200,
		headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": CACHE_OK },
		body: buildSitemapXml({ siteUrl: base.siteUrl, baseEntries: base.entries, index: index.clinics }),
	};
};

/** "/clinic/glow-med-spa-42" or "/clinic/42/" -> 42; anything else -> null. */
const clinicIdFromPath = (pathname) => {
	const match = typeof pathname === "string" ? pathname.match(/^\/clinic\/([^/]+)\/?$/) : null;
	return match ? toLookupId(match[1]) : null;
};

/**
 * What the middleware does with a /clinic/:param request, given the live
 * index (null if it could not be loaded).
 *
 * @returns {{ action: "notFound" } |
 *           { action: "unavailable" } |
 *           { action: "index" } |
 *           { action: "redirect", location: string, permanent: boolean } |
 *           { action: "lookup", clinicId: number }}
 *   "lookup": not indexable; ask whether the clinic exists (noindex vs 404).
 */
const decideClinicPage = (pathname, index) => {
	const clinicId = clinicIdFromPath(pathname);
	if (clinicId === null) return { action: "notFound" };
	if (!index) return { action: "unavailable" };
	const entry = index[String(clinicId)];
	if (!entry || typeof entry.path !== "string") return { action: "lookup", clinicId };
	if (entry.path !== pathname && /^\/clinic\/[a-z0-9-]+-\d+$/.test(entry.path)) {
		// Only the bare numeric URL redirects permanently: it never changes.
		// A slug mismatch is temporary, because the index can be up to an hour
		// (or a day, while stale) behind a rename; a cached 301 from the new
		// slug to the old one would loop once the index catches up.
		const permanent = /^\/clinic\/\d+\/?$/.test(pathname);
		return { action: "redirect", location: entry.path, permanent };
	}
	return { action: "index" };
};

/**
 * After a lookup: the clinic-exists answer (or null on failure) -> action.
 * A clinic that exists but is not in the index fails the rule: noindex.
 */
const decideAfterLookup = (existsPayload) => {
	if (!existsPayload || typeof existsPayload.exists !== "boolean") return { action: "unavailable" };
	return existsPayload.exists ? { action: "noindex" } : { action: "notFound" };
};

module.exports = {
	CACHE_OK,
	CACHE_NONE,
	RETRY_AFTER_SECONDS,
	MAX_CLINIC_ID,
	buildClinicIndex,
	isClinicIndexPayload,
	handleClinicIndex,
	handleClinicExists,
	buildSitemapXml,
	handleSitemap,
	clinicIdFromPath,
	decideClinicPage,
	decideAfterLookup,
};
