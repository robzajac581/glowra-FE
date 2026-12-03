/**
 * Vercel Routing Middleware (GLO-101): 301 the old numeric clinic URLs,
 * /clinic/:id, to the slug URLs, /clinic/{slug}-{id}.
 *
 * It runs only on numeric /clinic/:id paths (see config.matcher), never on
 * the slug pages, assets or anything else.
 *
 * The id -> path map is build/clinic-redirects.json, written by
 * scripts/prerender-clinics.js for every prerendered (indexable) clinic and
 * served as a static file of this same deployment. It is fetched once per
 * middleware instance and kept in memory. No search-api or Google call.
 *
 * Anything not in the map (or the map missing, e.g. the prerender was
 * skipped) passes through to the SPA, where src/pages/clinic/Clinic.jsx
 * redirects client-side to the slug URL.
 */
import clinicSlug from "./src/seo/clinicSlug.js";

export const config = {
	runtime: "nodejs",
	matcher: ["/clinic/:id(\\d+)", "/clinic/:id(\\d+)/"],
};

const MAP_PATH = "/clinic-redirects.json";
const FETCH_TIMEOUT_MS = 2000;
const RETRY_AFTER_FAILURE_MS = 60 * 1000;

let redirectMap = null;
let lastFailureAt = 0;

// The visitor's cookie is passed on only so the map can be read on preview
// deployments behind Vercel Authentication (a same-origin request either way).
// Production has no protection and needs no cookie.
const loadRedirectMap = async (origin, cookie) => {
	if (redirectMap) return redirectMap;
	if (Date.now() - lastFailureAt < RETRY_AFTER_FAILURE_MS) return null;
	try {
		const headers = { Accept: "application/json" };
		if (cookie) headers.Cookie = cookie;
		const response = await fetch(new URL(MAP_PATH, origin), {
			headers,
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
		});
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const data = await response.json();
		if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("not an object");
		redirectMap = data;
		return redirectMap;
	} catch (error) {
		lastFailureAt = Date.now();
		console.error(`clinic redirect map unavailable: ${error.message}`);
		return null;
	}
};

export default async function middleware(request) {
	const url = new URL(request.url);
	const map = await loadRedirectMap(url.origin, request.headers.get("cookie"));
	const target = clinicSlug.numericClinicRedirect(url.pathname, map);
	// Returning nothing lets the request continue to the static files / SPA.
	if (!target) return undefined;
	url.pathname = target;
	return Response.redirect(url.toString(), 301);
}
