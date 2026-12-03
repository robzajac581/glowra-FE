/**
 * Clinic URLs: /clinic/{name-slug}-{id} (GLO-101).
 *
 * The slug is computed from the clinic name here, never stored. Lookups use
 * only the trailing numeric id, so a renamed clinic's old URL still resolves;
 * the page (and the Vercel middleware for numeric URLs) then redirects to the
 * current slug.
 *
 * Used by:
 *   - every internal link to a clinic page (via clinicPath)
 *   - src/pages/clinic/Clinic.jsx (parse the id, redirect to the canonical path)
 *   - src/seo/clinicSeo.js (canonical URL and JSON-LD url)
 *   - scripts/prerender-clinics.js (output path, redirect map)
 *   - middleware.js (301 from /clinic/:id)
 *
 * CommonJS and plain syntax on purpose, for the same reasons as clinicSeo.js:
 * Node requires it from build scripts, webpack/Jest import it from React code,
 * and Vercel bundles it into the middleware. No spread, for...of or array
 * destructuring (CRA's Babel would add a runtime-helper import and break
 * module.exports).
 */

const MAX_SLUG_LENGTH = 60;

/**
 * "Glow & Co. Med Spa – Miami" -> "glow-and-co-med-spa-miami"
 *
 * @param {unknown} name clinic name
 * @returns {string} lowercase a-z0-9 words joined by "-", or "" if none
 */
const slugifyClinicName = (name) => {
	if (typeof name !== "string") return "";
	let slug = name
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/&/g, " and ")
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	if (slug.length > MAX_SLUG_LENGTH) {
		slug = slug.slice(0, MAX_SLUG_LENGTH);
		const lastDash = slug.lastIndexOf("-");
		if (lastDash > 0) slug = slug.slice(0, lastDash);
		slug = slug.replace(/-+$/g, "");
	}
	return slug;
};

const toClinicId = (value) => {
	const n = Number(value);
	return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * Site-relative path of a clinic page. Falls back to /clinic/{id} when the
 * name is unknown; that URL redirects to the slug URL.
 *
 * @param {number|string} clinicId
 * @param {unknown} clinicName
 * @returns {string}
 */
const clinicPath = (clinicId, clinicName) => {
	const id = toClinicId(clinicId);
	if (id === null) return "/search";
	const slug = slugifyClinicName(clinicName);
	return slug ? `/clinic/${slug}-${id}` : `/clinic/${id}`;
};

/**
 * The clinic id in a /clinic/:param segment: "glow-med-spa-42" -> 42,
 * "42" -> 42, "glow-med-spa" -> null.
 *
 * @param {unknown} param
 * @returns {number|null}
 */
const parseClinicId = (param) => {
	if (typeof param !== "string") return null;
	const match = param.match(/(?:^|-)(\d+)\/?$/);
	return match ? toClinicId(match[1]) : null;
};

/**
 * For the middleware: where an old numeric URL should 301 to.
 *
 * @param {string} pathname e.g. "/clinic/42" or "/clinic/42/"
 * @param {object|null} redirectMap { [clinicId]: "/clinic/slug-42" }
 * @returns {string|null} target path, or null to let the request through
 */
const numericClinicRedirect = (pathname, redirectMap) => {
	if (!redirectMap || typeof pathname !== "string") return null;
	const match = pathname.match(/^\/clinic\/(\d+)\/?$/);
	if (!match) return null;
	const target = redirectMap[String(Number(match[1]))];
	if (typeof target !== "string" || !/^\/clinic\/[a-z0-9-]+-\d+$/.test(target)) return null;
	return target === pathname ? null : target;
};

module.exports = {
	MAX_SLUG_LENGTH,
	slugifyClinicName,
	clinicPath,
	parseClinicId,
	numericClinicRedirect,
};
