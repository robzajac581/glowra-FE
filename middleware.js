/**
 * Vercel Routing Middleware for clinic pages (GLO-101, GLO-135).
 *
 * The server, not the browser, decides whether a clinic page is indexable,
 * from the same live list that builds /sitemap.xml (api/clinic-index.js, the
 * shared complete-data rule in src/seo/completeData.js). So the sitemap and
 * noindex always agree, and a failed API call in the browser can never hide
 * a good page.
 *
 * For every /clinic/:param request (see config.matcher):
 *   - indexable, canonical path  -> pass through (prerendered HTML or the SPA)
 *   - indexable, other path      -> redirect to /clinic/{slug}-{id}: 301 for
 *                                   old numeric URLs, 302 (uncached) for a
 *                                   renamed clinic's old slug
 *   - exists but fails the rule  -> pass through with X-Robots-Tag: noindex
 *   - no such clinic / bad id    -> 404 with the site's 404 page (also ids
 *                                   beyond SQL int range)
 *   - list or lookup unavailable -> 503 + Retry-After, never noindex
 *
 * Inputs come from this same deployment over HTTP, CDN-cached for an hour
 * (/api/clinic-index, /api/clinic-exists?id=N), and are kept briefly in
 * memory so most requests make no fetch at all. No Google call anywhere.
 * The decision logic itself is in server/seoIndex.js (unit-tested).
 */
import seoIndex from "./server/seoIndex.js";

export const config = {
	runtime: "nodejs",
	matcher: ["/clinic/:param", "/clinic/:param/"],
};

const FETCH_TIMEOUT_MS = 9500;
// The CDN holds each answer for an hour; memory only saves the round trip.
const MEMORY_TTL_MS = 5 * 60 * 1000;
// If a refresh fails, a recent good list is still a better answer than a 503.
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
const MAX_LOOKUPS = 2000;
// After a failed index fetch, wait this long before trying again, so an API
// outage doesn't turn every clinic hit into a function call and a full
// /indexable query on the 5-DTU database.
const RETRY_AFTER_FAILURE_MS = 60 * 1000;

let indexCache = null; // { clinics, fetchedAt }
let indexFailedAt = 0;
let indexRefresh = null; // in-flight fetch, shared by concurrent requests
const lookupCache = new Map(); // id -> { payload, fetchedAt }
let notFoundHtml = null;

// The visitor's cookie is passed on only so these same-origin reads work on
// preview deployments behind Vercel Authentication. Production needs none.
const getJson = async (url, cookie) => {
	const headers = { Accept: "application/json" };
	if (cookie) headers.Cookie = cookie;
	const response = await fetch(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
	if (!response.ok) throw new Error(`${url.pathname} HTTP ${response.status}`);
	return response.json();
};

// Fetch the index once; concurrent callers share the same promise. Resolves
// to true on success, false on failure (never rejects).
const refreshIndex = (origin, cookie) => {
	if (!indexRefresh) {
		indexRefresh = (async () => {
			try {
				const payload = await getJson(new URL("/api/clinic-index", origin), cookie);
				if (!seoIndex.isClinicIndexPayload(payload)) throw new Error("clinic index is malformed");
				indexCache = { clinics: payload.clinics, fetchedAt: Date.now() };
				return true;
			} catch (error) {
				indexFailedAt = Date.now();
				console.error(`clinic index unavailable: ${error.message}`);
				return false;
			} finally {
				indexRefresh = null;
			}
		})();
	}
	return indexRefresh;
};

const usableStale = (now) => (indexCache && now - indexCache.fetchedAt < MAX_STALE_MS ? indexCache.clinics : null);

/**
 * The live index, or null (-> 503). Waits for the network only when there is
 * no usable copy in memory: a stale copy is returned at once while a refresh
 * runs in the background, and for RETRY_AFTER_FAILURE_MS after a failure no
 * fetch is made at all.
 */
const loadIndex = async (origin, cookie) => {
	const now = Date.now();
	if (indexCache && now - indexCache.fetchedAt < MEMORY_TTL_MS) return indexCache.clinics;
	if (now - indexFailedAt < RETRY_AFTER_FAILURE_MS) return usableStale(now);
	const stale = usableStale(now);
	if (stale) {
		refreshIndex(origin, cookie);
		return stale;
	}
	return (await refreshIndex(origin, cookie)) ? indexCache.clinics : null;
};

const lookupClinic = async (origin, cookie, clinicId) => {
	const now = Date.now();
	const cached = lookupCache.get(clinicId);
	if (cached && now - cached.fetchedAt < MEMORY_TTL_MS) return cached.payload;
	try {
		const url = new URL(`/api/clinic-exists?id=${clinicId}`, origin);
		const headers = { Accept: "application/json" };
		if (cookie) headers.Cookie = cookie;
		const response = await fetch(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
		// 400 means the id can't be a clinic: a 404, not an outage.
		if (response.status === 400) return { clinicId, exists: false };
		if (!response.ok) throw new Error(`${url.pathname} HTTP ${response.status}`);
		const payload = await response.json();
		if (lookupCache.size >= MAX_LOOKUPS) lookupCache.clear();
		lookupCache.set(clinicId, { payload, fetchedAt: now });
		return payload;
	} catch (error) {
		console.error(`clinic ${clinicId} lookup failed: ${error.message}`);
		return null;
	}
};

const notFound = async (origin, cookie) => {
	if (!notFoundHtml) {
		try {
			const headers = cookie ? { Cookie: cookie } : {};
			const response = await fetch(new URL("/404.html", origin), {
				headers,
				signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
			});
			if (response.ok) notFoundHtml = await response.text();
		} catch (error) {
			console.error(`404 page unavailable: ${error.message}`);
		}
	}
	return new Response(notFoundHtml || "<!doctype html><title>Page not found</title><h1>Page not found</h1>", {
		status: 404,
		headers: { "Content-Type": "text/html; charset=utf-8" },
	});
};

const unavailable = () =>
	new Response(
		"<!doctype html><title>Temporarily unavailable</title><h1>This page is temporarily unavailable</h1><p>Please try again in a few minutes.</p>",
		{
			status: 503,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": seoIndex.CACHE_NONE,
				"Retry-After": String(seoIndex.RETRY_AFTER_SECONDS),
			},
		}
	);

// What next({ headers }) from @vercel/functions returns: continue to the
// static file / SPA and add these headers to its response. Inlined to avoid
// a new dependency.
const continueWithHeaders = (headers) =>
	new Response(null, { headers: Object.assign({ "x-middleware-next": "1" }, headers) });

export default async function middleware(request) {
	const url = new URL(request.url);
	const cookie = request.headers.get("cookie");

	if (seoIndex.clinicIdFromPath(url.pathname) === null) return notFound(url.origin, cookie);

	let decision = seoIndex.decideClinicPage(url.pathname, await loadIndex(url.origin, cookie));
	if (decision.action === "lookup") {
		decision = seoIndex.decideAfterLookup(await lookupClinic(url.origin, cookie, decision.clinicId));
	}

	switch (decision.action) {
		case "index":
			// Returning nothing lets the request continue to the static files / SPA.
			return undefined;
		case "redirect":
			url.pathname = decision.location;
			// 301 only for bare numeric URLs; slug changes are 302 and uncached
			// (see decideClinicPage).
			return new Response(null, {
				status: decision.permanent ? 301 : 302,
				headers: decision.permanent
					? { Location: url.toString() }
					: { Location: url.toString(), "Cache-Control": seoIndex.CACHE_NONE },
			});
		case "noindex":
			return continueWithHeaders({ "X-Robots-Tag": "noindex" });
		case "notFound":
			return notFound(url.origin, cookie);
		default:
			return unavailable();
	}
}
