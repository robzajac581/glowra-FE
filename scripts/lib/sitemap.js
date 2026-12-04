/**
 * Pure helpers for the sitemap (GLO-100): core pages + blog posts + every
 * clinic that meets the complete-data bar.
 *
 * No network and no filesystem here, so src/prerender/sitemap.test.js can
 * test it under Jest. scripts/generate-sitemap.js writes the file.
 *
 * lastmod is only written when it is known: a blog post's updatedAt (or its
 * date), a clinic's updatedAt from GET /api/clinics/indexable, and the newest
 * post for /blog. Home and /search get none rather than a made-up "now".
 */

const { clinicPath } = require("../../src/seo/clinicSlug");
const { isCompleteDataClinic } = require("../../src/seo/completeData");
const { isValidClinic } = require("./clinic-prerender");

const escapeXml = (value = "") =>
	String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");

/** ISO 8601 string for a valid date-like value, else null. */
const toIsoDate = (value) => {
	if (value === null || value === undefined || value === "") return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const latest = (isoDates) => {
	const valid = isoDates.filter(Boolean).sort();
	return valid.length ? valid[valid.length - 1] : null;
};

/** Clinics that get a sitemap entry: well-formed and complete data. */
const indexableClinics = (clinics) =>
	(Array.isArray(clinics) ? clinics : []).filter((c) => isValidClinic(c) && isCompleteDataClinic(c));

const blogPostLastMod = (post) => toIsoDate(post.updatedAt) || toIsoDate(post.date);

/**
 * @param {{ siteUrl: string, blogPosts?: object[], clinics?: object[] }} input
 * @returns {{ loc: string, lastmod: string|null }[]}
 */
const buildSitemapEntries = ({ siteUrl, blogPosts = [], clinics = [] }) => {
	const base = String(siteUrl).trim().replace(/\/+$/, "");
	const posts = (Array.isArray(blogPosts) ? blogPosts : []).filter(
		(p) => p && typeof p.slug === "string" && p.slug.trim() !== ""
	);

	const entries = [
		{ loc: `${base}/`, lastmod: null },
		{ loc: `${base}/search`, lastmod: null },
		{ loc: `${base}/blog`, lastmod: latest(posts.map(blogPostLastMod)) },
	];
	for (const post of posts) {
		entries.push({
			loc: `${base}/blog/${encodeURIComponent(post.slug.trim())}`,
			lastmod: blogPostLastMod(post),
		});
	}
	for (const clinic of indexableClinics(clinics)) {
		entries.push({
			loc: `${base}${clinicPath(clinic.clinicId, clinic.clinicName)}`,
			lastmod: toIsoDate(clinic.updatedAt),
		});
	}

	const seen = new Set();
	return entries.filter((e) => (seen.has(e.loc) ? false : seen.add(e.loc)));
};

/** @param {{ loc: string, lastmod: string|null }[]} entries */
const renderSitemapXml = (entries) => {
	const urls = entries
		.map((e) => {
			const lastmod = e.lastmod ? `\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>` : "";
			return `  <url>\n    <loc>${escapeXml(e.loc)}</loc>${lastmod}\n  </url>`;
		})
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
};

module.exports = {
	escapeXml,
	toIsoDate,
	indexableClinics,
	buildSitemapEntries,
	renderSitemapXml,
};
