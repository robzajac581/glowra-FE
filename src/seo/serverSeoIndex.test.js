/**
 * @jest-environment node
 */
// GLO-135: noindex and the sitemap are decided on the server from the same
// live list. Node environment for AbortSignal.timeout; Jest 27 has no
// Response/Request there, so whatwg-fetch (already installed via
// react-app-polyfill) stands in for the Vercel runtime's.
const { Response, Request, Headers } = require("whatwg-fetch");

Object.assign(global, { Response, Request, Headers });
const seoIndex = require("../../server/seoIndex");
const { isCompleteDataClinic } = require("./completeData");

const SITE = "https://www.glowra.com";
const ORIGIN = "https://www.glowra.com";

const procedures = (n) =>
	Array.from({ length: n }, (_, i) => ({ procedureName: `P${i}`, category: "Face", price: 100 + i }));

const COMPLETE = {
	clinicId: 42,
	clinicName: "Glow Med Spa",
	rating: 4.8,
	photoUrl: "https://api.example/photo/1",
	updatedAt: "2026-12-01T00:00:00.000Z",
	procedures: procedures(3),
};
// Passes the API's SQL bar but not the shared rule (0.0 rating).
const THIN = { clinicId: 7, clinicName: "Thin Clinic", rating: 0, photoUrl: "x", procedures: procedures(3) };

const jsonResponse = (body, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("buildClinicIndex", () => {
	test("keeps exactly the clinics that pass the shared complete-data rule", () => {
		const index = seoIndex.buildClinicIndex([COMPLETE, THIN, { clinicId: "bad" }]);
		expect(index).toEqual({ 42: { path: "/clinic/glow-med-spa-42", lastmod: "2026-12-01T00:00:00.000Z" } });
		expect(isCompleteDataClinic(COMPLETE)).toBe(true);
		expect(isCompleteDataClinic(THIN)).toBe(false);
	});
});

describe("handleClinicIndex", () => {
	test("200 with an hour of CDN cache", async () => {
		const fetchImpl = jest.fn(async () => jsonResponse({ clinics: [COMPLETE, THIN] }));
		const result = await seoIndex.handleClinicIndex({ apiBaseUrl: "https://api.example/", fetchImpl });
		expect(fetchImpl.mock.calls[0][0]).toBe("https://api.example/api/clinics/indexable");
		expect(result.status).toBe(200);
		expect(result.headers["Cache-Control"]).toContain("s-maxage=3600");
		expect(JSON.parse(result.body)).toMatchObject({ count: 1, clinics: { 42: { path: "/clinic/glow-med-spa-42" } } });
	});

	test.each([
		["HTTP 500", async () => jsonResponse({ error: "x" }, 500)],
		["network error", async () => { throw new TypeError("fetch failed"); }],
		["no clinics array", async () => jsonResponse({ nope: true })],
		["empty clinics array", async () => jsonResponse({ clinics: [] })],
		["no clinic passes the rule", async () => jsonResponse({ clinics: [THIN] })],
	])("API failure (%s) is an uncached 503 with Retry-After", async (_, fetchImpl) => {
		const result = await seoIndex.handleClinicIndex({ apiBaseUrl: "https://api.example", fetchImpl });
		expect(result.status).toBe(503);
		expect(result.headers["Retry-After"]).toBe("120");
		expect(result.headers["Cache-Control"]).toBe("no-store");
	});
});

describe("handleClinicExists", () => {
	test("200 -> exists, 404 -> missing, both cached", async () => {
		const ok = await seoIndex.handleClinicExists({
			apiBaseUrl: "https://api.example",
			clinicId: "7",
			fetchImpl: async () => jsonResponse({ clinicId: 7 }),
		});
		expect(JSON.parse(ok.body)).toEqual({ clinicId: 7, exists: true });
		const missing = await seoIndex.handleClinicExists({
			apiBaseUrl: "https://api.example",
			clinicId: "8",
			fetchImpl: async () => jsonResponse({ error: "Clinic not found" }, 404),
		});
		expect(JSON.parse(missing.body)).toEqual({ clinicId: 8, exists: false });
		expect(missing.headers["Cache-Control"]).toContain("s-maxage=3600");
	});

	test("API error is a 503, never 'missing'", async () => {
		const result = await seoIndex.handleClinicExists({
			apiBaseUrl: "https://api.example",
			clinicId: "7",
			fetchImpl: async () => jsonResponse({ error: "x" }, 500),
		});
		expect(result.status).toBe(503);
	});

	test("rejects an id beyond SQL int range without calling the API", async () => {
		const fetchImpl = jest.fn();
		for (const id of ["2147483648", "99999999999", "99999999999999999999"]) {
			const result = await seoIndex.handleClinicExists({ apiBaseUrl: "x", clinicId: id, fetchImpl });
			expect(result.status).toBe(400);
		}
		const max = await seoIndex.handleClinicExists({
			apiBaseUrl: "https://api.example",
			clinicId: "2147483647",
			fetchImpl: async () => jsonResponse({ error: "Clinic not found" }, 404),
		});
		expect(JSON.parse(max.body)).toEqual({ clinicId: 2147483647, exists: false });
		expect(fetchImpl).not.toHaveBeenCalled();
	});

	test("rejects a non-integer id without calling the API", async () => {
		const fetchImpl = jest.fn();
		const result = await seoIndex.handleClinicExists({ apiBaseUrl: "x", clinicId: "7 OR 1=1", fetchImpl });
		expect(result.status).toBe(400);
		expect(fetchImpl).not.toHaveBeenCalled();
	});
});

describe("decideClinicPage / decideAfterLookup", () => {
	const index = seoIndex.buildClinicIndex([COMPLETE]);

	test("complete clinic on its canonical path is indexable", () => {
		expect(seoIndex.decideClinicPage("/clinic/glow-med-spa-42", index)).toEqual({ action: "index" });
	});

	test("bare numeric paths redirect permanently", () => {
		["/clinic/42", "/clinic/42/", "/clinic/042"].forEach((p) =>
			expect(seoIndex.decideClinicPage(p, index)).toEqual({
				action: "redirect",
				location: "/clinic/glow-med-spa-42",
				permanent: true,
			})
		);
	});

	test("slug mismatches redirect temporarily (the index may lag a rename)", () => {
		["/clinic/old-name-42", "/clinic/glow-med-spa-42/"].forEach((p) =>
			expect(seoIndex.decideClinicPage(p, index)).toEqual({
				action: "redirect",
				location: "/clinic/glow-med-spa-42",
				permanent: false,
			})
		);
	});

	test("a clinic not in the index is looked up: exists -> noindex, missing -> 404", () => {
		expect(seoIndex.decideClinicPage("/clinic/thin-clinic-7", index)).toEqual({ action: "lookup", clinicId: 7 });
		expect(seoIndex.decideAfterLookup({ exists: true })).toEqual({ action: "noindex" });
		expect(seoIndex.decideAfterLookup({ exists: false })).toEqual({ action: "notFound" });
	});

	test("no id in the path is a 404", () => {
		expect(seoIndex.decideClinicPage("/clinic/glow-med-spa", index)).toEqual({ action: "notFound" });
	});

	test("an id beyond SQL int range is a 404, not a lookup", () => {
		["/clinic/2147483648", "/clinic/99999999999", "/clinic/junk-99999999999999999999"].forEach((p) => {
			expect(seoIndex.clinicIdFromPath(p)).toBeNull();
			expect(seoIndex.decideClinicPage(p, index)).toEqual({ action: "notFound" });
		});
		expect(seoIndex.clinicIdFromPath("/clinic/x-2147483647")).toBe(2147483647);
	});

	test("an empty index payload is not trusted", () => {
		expect(seoIndex.isClinicIndexPayload({ clinics: {} })).toBe(false);
		expect(seoIndex.isClinicIndexPayload({ clinics: index })).toBe(true);
	});

	test("no index or failed lookup is 'unavailable', never noindex", () => {
		expect(seoIndex.decideClinicPage("/clinic/glow-med-spa-42", null)).toEqual({ action: "unavailable" });
		expect(seoIndex.decideAfterLookup(null)).toEqual({ action: "unavailable" });
	});
});

describe("handleSitemap", () => {
	const base = {
		siteUrl: SITE,
		entries: [
			{ loc: `${SITE}/`, lastmod: null },
			{ loc: `${SITE}/blog/hello`, lastmod: "2026-11-01T00:00:00.000Z" },
		],
	};

	const fetchFor = (indexBody, indexStatus = 200) =>
		jest.fn(async (url) =>
			String(url).endsWith("/sitemap-base.json") ? jsonResponse(base) : jsonResponse(indexBody, indexStatus)
		);

	test("lists base pages plus exactly the server's indexable clinics", async () => {
		const index = seoIndex.buildClinicIndex([COMPLETE, THIN]);
		const result = await seoIndex.handleSitemap({ origin: ORIGIN, fetchImpl: fetchFor({ clinics: index }) });
		expect(result.status).toBe(200);
		expect(result.headers["Content-Type"]).toContain("application/xml");
		expect(result.headers["Cache-Control"]).toContain("s-maxage=3600");
		const locs = Array.from(result.body.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
		const clinicLocs = locs.filter((l) => l.includes("/clinic/"));
		expect(clinicLocs).toEqual(Object.values(index).map((c) => `${SITE}${c.path}`));
		expect(clinicLocs).toEqual([`${SITE}/clinic/glow-med-spa-42`]);
		expect(locs).toContain(`${SITE}/blog/hello`);
		expect(result.body).toContain("<lastmod>2026-12-01T00:00:00.000Z</lastmod>");
	});

	test("empty clinic index -> 503, never a sitemap without clinics", async () => {
		const result = await seoIndex.handleSitemap({ origin: ORIGIN, fetchImpl: fetchFor({ clinics: {} }) });
		expect(result.status).toBe(503);
		expect(result.body).not.toContain("<urlset");
	});

	test("clinic index unavailable -> 503, not a sitemap without clinics", async () => {
		const result = await seoIndex.handleSitemap({ origin: ORIGIN, fetchImpl: fetchFor({ error: "x" }, 503) });
		expect(result.status).toBe(503);
		expect(result.headers["Retry-After"]).toBe("120");
		expect(result.body).not.toContain("<urlset");
	});
});

describe("middleware", () => {
	let middleware;
	let fetchMock;
	const realFetch = global.fetch;

	// Routes this deployment's own endpoints to fakes.
	const routes = (handlers) =>
		jest.fn(async (url) => {
			const u = new URL(String(url));
			const handler = handlers[u.pathname];
			if (!handler) throw new Error(`unexpected fetch ${u.pathname}`);
			return handler(u);
		});

	const indexBody = { clinics: seoIndex.buildClinicIndex([COMPLETE]) };

	beforeEach(() => {
		jest.resetModules();
		middleware = require("../../middleware").default;
		jest.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		global.fetch = realFetch;
		console.error.mockRestore();
	});

	const run = (path) => middleware(new Request(`${ORIGIN}${path}`));

	test("complete clinic passes through with no noindex", async () => {
		global.fetch = fetchMock = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		expect(await run("/clinic/glow-med-spa-42")).toBeUndefined();
	});

	test("old numeric URL gets a 301 from the live index", async () => {
		global.fetch = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		const res = await run("/clinic/42");
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe(`${ORIGIN}/clinic/glow-med-spa-42`);
	});

	test("old slug gets an uncached 302, so a lagging index can't cause a cached loop", async () => {
		global.fetch = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		const res = await run("/clinic/old-name-42?x=1");
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe(`${ORIGIN}/clinic/glow-med-spa-42?x=1`);
		expect(res.headers.get("cache-control")).toBe("no-store");
	});

	test("a huge id is a 404 without any fetch but the 404 page", async () => {
		global.fetch = fetchMock = routes({ "/404.html": () => new Response("<h1>custom 404</h1>", { status: 200 }) });
		const res = await run("/clinic/99999999999");
		expect(res.status).toBe(404);
		expect(fetchMock.mock.calls.map((c) => new URL(String(c[0])).pathname)).toEqual(["/404.html"]);
	});

	test("a 400 from clinic-exists is a 404, not a 503", async () => {
		global.fetch = routes({
			"/api/clinic-index": () => jsonResponse(indexBody),
			"/api/clinic-exists": () => jsonResponse({ error: "bad id" }, 400),
			"/404.html": () => new Response("<h1>custom 404</h1>", { status: 200 }),
		});
		const res = await run("/clinic/thin-clinic-7");
		expect(res.status).toBe(404);
	});

	test("an empty index is a 503 with no noindex, not noindex on every clinic", async () => {
		global.fetch = routes({
			"/api/clinic-index": () => jsonResponse({ clinics: {} }),
			"/api/clinic-exists": () => jsonResponse({ clinicId: 42, exists: true }),
		});
		const res = await run("/clinic/glow-med-spa-42");
		expect(res.status).toBe(503);
		expect(res.headers.get("x-robots-tag")).toBeNull();
	});

	test("thin clinic continues to the page with X-Robots-Tag: noindex", async () => {
		global.fetch = routes({
			"/api/clinic-index": () => jsonResponse(indexBody),
			"/api/clinic-exists": (u) => jsonResponse({ clinicId: Number(u.searchParams.get("id")), exists: true }),
		});
		const res = await run("/clinic/thin-clinic-7");
		expect(res.headers.get("x-middleware-next")).toBe("1");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
	});

	test("missing clinic is a real 404 with the site's 404 page", async () => {
		global.fetch = routes({
			"/api/clinic-index": () => jsonResponse(indexBody),
			"/api/clinic-exists": () => jsonResponse({ clinicId: 9, exists: false }),
			"/404.html": () => new Response("<h1>custom 404</h1>", { status: 200 }),
		});
		const res = await run("/clinic/gone-9");
		expect(res.status).toBe(404);
		expect(await res.text()).toBe("<h1>custom 404</h1>");
		expect(res.headers.get("x-robots-tag")).toBeNull();
	});

	test("API failure is a 503 with Retry-After and no noindex", async () => {
		global.fetch = routes({ "/api/clinic-index": () => jsonResponse({ error: "down" }, 503) });
		const res = await run("/clinic/glow-med-spa-42");
		expect(res.status).toBe(503);
		expect(res.headers.get("retry-after")).toBe("120");
		expect(res.headers.get("x-robots-tag")).toBeNull();
		expect(res.headers.get("x-middleware-next")).toBeNull();
	});

	test("lookup failure for a non-indexed clinic is a 503, not noindex", async () => {
		global.fetch = routes({
			"/api/clinic-index": () => jsonResponse(indexBody),
			"/api/clinic-exists": () => jsonResponse({ error: "down" }, 503),
		});
		const res = await run("/clinic/thin-clinic-7");
		expect(res.status).toBe(503);
		expect(res.headers.get("x-robots-tag")).toBeNull();
	});

	test("after a failed index fetch, the next request within 60s makes no fetch", async () => {
		global.fetch = fetchMock = routes({ "/api/clinic-index": () => jsonResponse({ error: "down" }, 503) });
		expect((await run("/clinic/glow-med-spa-42")).status).toBe(503);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect((await run("/clinic/glow-med-spa-42")).status).toBe(503);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	test("retries the index once the 60s backoff has passed", async () => {
		const now = jest.spyOn(Date, "now").mockReturnValue(1000000);
		global.fetch = fetchMock = routes({ "/api/clinic-index": () => jsonResponse({ error: "down" }, 503) });
		await run("/clinic/glow-med-spa-42");
		now.mockReturnValue(1000000 + 61 * 1000);
		global.fetch = fetchMock = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		expect(await run("/clinic/glow-med-spa-42")).toBeUndefined();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		now.mockRestore();
	});

	test("a stale copy is served at once while a refresh runs, and kept during the backoff", async () => {
		const now = jest.spyOn(Date, "now").mockReturnValue(1000000);
		global.fetch = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		expect(await run("/clinic/glow-med-spa-42")).toBeUndefined();

		// Past the 5-minute memory TTL; the refresh hangs, then fails.
		now.mockReturnValue(1000000 + 6 * 60 * 1000);
		let fail;
		global.fetch = fetchMock = jest.fn(
			() => new Promise((resolve) => {
				fail = () => resolve(jsonResponse({ error: "down" }, 503));
			})
		);
		expect(await run("/clinic/glow-med-spa-42")).toBeUndefined();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		fail();
		await new Promise((r) => setTimeout(r, 0));

		// Within the backoff: stale copy, no fetch.
		expect(await run("/clinic/glow-med-spa-42")).toBeUndefined();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		now.mockRestore();
	});

	test("the index is cached in memory between requests", async () => {
		global.fetch = fetchMock = routes({ "/api/clinic-index": () => jsonResponse(indexBody) });
		await run("/clinic/glow-med-spa-42");
		await run("/clinic/glow-med-spa-42");
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	test("vercel.json is valid and routes /sitemap.xml to the function before static files", () => {
		const fs = require("fs");
		const path = require("path");
		const { routes } = JSON.parse(fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf8"));
		const sitemap = routes.findIndex((r) => r.dest === "/api/sitemap");
		const filesystem = routes.findIndex((r) => r.handle === "filesystem");
		expect(sitemap).toBeGreaterThanOrEqual(0);
		expect(sitemap).toBeLessThan(filesystem);
		expect(new RegExp(`^${routes[sitemap].src}$`).test("/sitemap.xml")).toBe(true);
		expect(new RegExp(`^${routes[sitemap].src}$`).test("/sitemapXxml")).toBe(false);
	});

	test("matcher covers every clinic page", () => {
		const { config } = require("../../middleware");
		expect(config.matcher).toEqual(["/clinic/:param", "/clinic/:param/"]);
	});
});
