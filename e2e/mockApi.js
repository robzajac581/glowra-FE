// Network mocking for the Playwright smoke suite (GLO-126).
//
// One context-wide route handles every request the page makes:
//   - the local e2e server (127.0.0.1:PORT): passed through
//   - the search API host: answered from fixtures
//   - the contact-request API host: recorded and answered with success
//   - anything else (Google Maps/Places, photo hosts, PostHog, fonts, the
//     production APIs on onrender.com, ...): aborted
// So no test can send a real booking, call Google, or hit production.

const { BASE_URL, API_URL, BOOKING_API_URL } = require("./config");
const fx = require("./fixtures");

const CORS = { "Access-Control-Allow-Origin": "*" };

const json = (route, body, status = 200) =>
	route.fulfill({ status, contentType: "application/json", headers: CORS, body: JSON.stringify(body) });

const CLINIC_101 = {
	"/api/clinics/101": fx.CLINIC_101,
	"/api/clinics/101/providers": fx.PROVIDERS_101,
	"/api/clinics/101/procedures": fx.PROCEDURES_101,
	"/api/clinics/101/photos": fx.PHOTOS_101,
};

const searchApi = (route, url, calls) => {
	const { pathname, searchParams } = url;

	// Photo proxy: never forwarded (each real hit can be a paid Google call).
	if (pathname.startsWith("/api/photos/proxy/")) {
		return route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: fx.PNG_1X1 });
	}

	if (pathname === "/api/clinics/search-index") {
		const clinicName = (searchParams.get("clinicName") || "").toLowerCase();
		const clinics = clinicName
			? fx.SEARCH_INDEX_CLINICS.filter((c) => c.clinicName.toLowerCase().includes(clinicName))
			: fx.SEARCH_INDEX_CLINICS;
		return json(route, fx.searchIndex(clinics));
	}
	if (pathname === "/api/clinics/nearby-top-rated") return json(route, { clinics: fx.SEARCH_INDEX_CLINICS });
	if (CLINIC_101[pathname]) return json(route, CLINIC_101[pathname]);

	calls.unmocked.push(pathname);
	return json(route, { error: `No e2e fixture for ${pathname}` }, 404);
};

const bookingApi = (route, url, calls) => {
	const request = route.request();
	if (request.method() === "OPTIONS") {
		return route.fulfill({
			status: 204,
			headers: { ...CORS, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" },
		});
	}
	if (request.method() === "POST" && url.pathname === "/api/consultation-requests") {
		calls.bookings.push(request.postDataJSON());
		return json(route, { success: true, requestId: 4242 }, 201);
	}
	calls.unmocked.push(`${request.method()} ${url.pathname}`);
	return json(route, { error: "unexpected e2e booking call" }, 404);
};

/**
 * Installs the mocks on the page's browser context.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<{ bookings: object[], blocked: string[], unmocked: string[] }>}
 *   bookings: parsed JSON bodies POSTed to the contact-request API;
 *   blocked: URLs to any other outside host (aborted);
 *   unmocked: API paths with no fixture (answered 404).
 */
async function mockApis(page) {
	const calls = { bookings: [], blocked: [], unmocked: [] };

	await page.context().route("**/*", (route) => {
		const url = new URL(route.request().url());
		if (url.origin === BASE_URL) return route.continue();
		if (url.origin === API_URL) return searchApi(route, url, calls);
		if (url.origin === BOOKING_API_URL) return bookingApi(route, url, calls);
		calls.blocked.push(url.href);
		return route.abort("blockedbyclient");
	});

	return calls;
}

module.exports = { mockApis };
