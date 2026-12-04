#!/usr/bin/env node
/**
 * Writes static HTML for /clinic/{slug}-{id} into build/ for every clinic
 * that meets the complete-data bar, so crawlers that don't run JavaScript (GPTBot,
 * ClaudeBot, PerplexityBot) see the clinic's name, address, procedures and
 * prices (GLO-98).
 *
 * Same approach as prerender-blog.js: fill build/index.html, no headless
 * browser. The app mounts with createRoot, which replaces #root.
 *
 * Data: ONE read-only request to GET {REACT_APP_API_URL}/api/clinics/indexable.
 * That endpoint is DB only (no Google calls). This script never fetches photo
 * URLs, and JSON-LD never names a URL on the photo proxy, because each proxied
 * photo can be a paid Google call (see src/seo/clinicSeo.js, GLO-99).
 *
 * It also writes build/clinic-redirects.json ({ [clinicId]: "/clinic/slug-id" })
 * for the same clinics. middleware.js reads it to answer the old numeric
 * /clinic/:id URLs with a 301 (GLO-101). Clinics not in the file fall through
 * to the SPA, which redirects client-side.
 *
 * It then rewrites build/sitemap.xml (GLO-100): core pages + blog posts + the
 * clinics from the same response that meet the complete-data bar, with each
 * clinic's updatedAt as lastmod. No extra request.
 *
 * Unlike the blog prerender, a failure here does NOT fail the build: if the
 * API is down, slow (Render cold start), or doesn't have the endpoint yet,
 * the build logs a warning, the clinic pages stay client-rendered, as they
 * were before, and build/sitemap.xml stays the fallback written before the
 * build by scripts/generate-sitemap.js (core pages + blog, no clinics). Set PRERENDER_CLINICS=false to skip it on purpose.
 */
const fs = require("fs");
const path = require("path");

process.env.NODE_ENV = process.env.NODE_ENV || "production";
require("./load-env.js");

const { isValidClinic, renderClinic, fillTemplate, clinicOutputPath } = require("./lib/clinic-prerender");
const { writeSitemap } = require("./generate-sitemap");
const { isCompleteDataClinic } = require("../src/seo/completeData");

const ROOT = path.join(__dirname, "..");
const BUILD_DIR = path.join(ROOT, "build");
const TEMPLATE_PATH = path.join(BUILD_DIR, "index.html");
const REDIRECTS_PATH = path.join(BUILD_DIR, "clinic-redirects.json");
const SITEMAP_PATH = path.join(BUILD_DIR, "sitemap.xml");
const SITE_URL = (process.env.REACT_APP_SITE_URL || "https://www.glowra.com").trim().replace(/\/+$/, "");
const API_BASE_URL = (process.env.REACT_APP_API_URL || "http://localhost:3001").trim().replace(/\/+$/, "");
const ENDPOINT = `${API_BASE_URL}/api/clinics/indexable`;
// Render's free tier can take ~a minute to wake up.
const TIMEOUT_MS = Number(process.env.PRERENDER_CLINICS_TIMEOUT_MS) || 90000;

const skip = (reason) => {
	console.warn(
		`WARNING: clinic prerender skipped: ${reason}. Clinic pages stay client-rendered and /clinic/:id redirects client-side.`
	);
	process.exit(0);
};

const fetchClinics = async () => {
	let response;
	try {
		response = await fetch(ENDPOINT, {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
	} catch (error) {
		skip(`could not reach ${ENDPOINT} (${error.name}: ${error.message})`);
	}
	if (!response.ok) skip(`${ENDPOINT} returned HTTP ${response.status}`);
	let data;
	try {
		data = await response.json();
	} catch {
		skip(`${ENDPOINT} did not return JSON`);
	}
	if (!data || !Array.isArray(data.clinics)) skip(`${ENDPOINT} returned no clinics array`);
	return data.clinics;
};

const run = async () => {
	if (String(process.env.PRERENDER_CLINICS).toLowerCase() === "false") skip("PRERENDER_CLINICS=false");
	if (!fs.existsSync(TEMPLATE_PATH)) skip(`missing ${TEMPLATE_PATH} (run the build first)`);

	const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
	const clinics = await fetchClinics();

	const redirects = {};
	let written = 0;
	let invalid = 0;
	let thin = 0;
	for (const clinic of clinics) {
		if (!isValidClinic(clinic)) {
			invalid += 1;
			continue;
		}
		// The API applies the bar in SQL; re-check it with the same predicate
		// the sitemap uses (e.g. a 0.0 rating), so every prerendered, indexable
		// page is also in the sitemap. Skipped clinics stay client-rendered,
		// where Clinic.jsx marks them noindex (GLO-100).
		if (!isCompleteDataClinic(clinic)) {
			thin += 1;
			continue;
		}
		let html;
		try {
			html = fillTemplate(template, renderClinic(clinic, SITE_URL));
		} catch (error) {
			// A template problem affects every page; stop rather than half-write.
			skip(`template error: ${error.message}`);
		}
		// clinicId is a validated positive integer and the slug is [a-z0-9-],
		// so this path is safe.
		const outPath = clinicOutputPath(clinic);
		const outDir = path.join(BUILD_DIR, outPath);
		fs.mkdirSync(outDir, { recursive: true });
		fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
		redirects[clinic.clinicId] = `/${outPath}`;
		written += 1;
	}
	fs.writeFileSync(REDIRECTS_PATH, JSON.stringify(redirects), "utf8");

	if (invalid) console.warn(`WARNING: clinic prerender skipped ${invalid} malformed clinic record(s)`);
	if (thin) console.warn(`WARNING: clinic prerender skipped ${thin} clinic(s) below the complete-data bar`);
	console.log(`Prerendered ${written} clinic page(s) from ${ENDPOINT}`);

	try {
		const urls = writeSitemap({ outPath: SITEMAP_PATH, clinics });
		console.log(`Wrote ${SITEMAP_PATH} with ${urls} URL(s), including complete-data clinics`);
	} catch (error) {
		// The fallback sitemap written before the build is still in build/.
		console.warn(`WARNING: sitemap with clinics not written: ${error.message}. Fallback sitemap kept.`);
	}
};

run().catch((error) => skip(`unexpected error: ${error.message}`));
