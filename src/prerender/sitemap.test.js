const { buildSitemapEntries, renderSitemapXml, toIsoDate } = require("../../scripts/lib/sitemap");

const SITE = "https://www.glowra.com/";

const clinic = (overrides = {}) => ({
	clinicId: 42,
	clinicName: "Glow & Co Med Spa",
	rating: 4.7,
	photoUrl: "https://api.example.test/api/photos/proxy/9?size=medium",
	updatedAt: "2026-11-30T08:00:00.000Z",
	procedures: [
		{ procedureName: "Botox", price: 12 },
		{ procedureName: "Lip Filler", price: 650 },
		{ procedureName: "HydraFacial", price: 199 },
	],
	...overrides,
});

const posts = [
	{ slug: "lip-filler-cost-guide", date: "2026-04-20T00:00:00.000Z", updatedAt: "2026-05-01T10:00:00.000Z" },
	{ slug: "best-age-for-botox", date: "2026-04-18T00:00:00.000Z" },
];

describe("sitemap", () => {
	it("lists core pages, blog posts and complete-data clinics with known lastmods", () => {
		const entries = buildSitemapEntries({ siteUrl: SITE, blogPosts: posts, clinics: [clinic()] });
		expect(entries).toEqual([
			{ loc: "https://www.glowra.com/", lastmod: null },
			{ loc: "https://www.glowra.com/search", lastmod: null },
			{ loc: "https://www.glowra.com/blog", lastmod: "2026-05-01T10:00:00.000Z" },
			{ loc: "https://www.glowra.com/blog/lip-filler-cost-guide", lastmod: "2026-05-01T10:00:00.000Z" },
			{ loc: "https://www.glowra.com/blog/best-age-for-botox", lastmod: "2026-04-18T00:00:00.000Z" },
			{ loc: "https://www.glowra.com/clinic/glow-and-co-med-spa-42", lastmod: "2026-11-30T08:00:00.000Z" },
		]);
	});

	it("leaves out clinics below the complete-data bar and malformed records", () => {
		const clinics = [
			clinic({ clinicId: 1, clinicName: "Two Prices", procedures: clinic().procedures.slice(0, 2) }),
			clinic({ clinicId: 2, clinicName: "No Photo", photoUrl: null }),
			clinic({ clinicId: "4", clinicName: "Bad Id" }),
			clinic({ clinicId: 5, clinicName: "Complete" }),
		];
		const locs = buildSitemapEntries({ siteUrl: SITE, clinics }).map((e) => e.loc);
		expect(locs.filter((l) => l.includes("/clinic/"))).toEqual(["https://www.glowra.com/clinic/complete-5"]);
	});

	it("lists a clinic that has no Google rating (GLO-146)", () => {
		const entries = buildSitemapEntries({ siteUrl: SITE, clinics: [clinic({ rating: null })] });
		expect(entries.map((e) => e.loc)).toContain("https://www.glowra.com/clinic/glow-and-co-med-spa-42");
	});

	it("omits lastmod for a clinic without a valid updatedAt and dedupes URLs", () => {
		const entries = buildSitemapEntries({
			siteUrl: SITE,
			clinics: [clinic({ updatedAt: "not a date" }), clinic({ updatedAt: null })],
		});
		const clinicEntries = entries.filter((e) => e.loc.includes("/clinic/"));
		expect(clinicEntries).toEqual([{ loc: "https://www.glowra.com/clinic/glow-and-co-med-spa-42", lastmod: null }]);
	});

	it("falls back to core pages + blog when there are no clinics (API unreachable)", () => {
		const entries = buildSitemapEntries({ siteUrl: SITE, blogPosts: posts, clinics: undefined });
		expect(entries).toHaveLength(5);
		expect(entries.some((e) => e.loc.includes("/clinic/"))).toBe(false);
	});

	it("renders valid sitemap XML, escaping and skipping empty lastmod", () => {
		const xml = renderSitemapXml([
			{ loc: "https://www.glowra.com/", lastmod: null },
			{ loc: "https://www.glowra.com/a?b=1&c=2", lastmod: "2026-11-30T08:00:00.000Z" },
		]);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
		expect(xml).toContain("  <url>\n    <loc>https://www.glowra.com/</loc>\n  </url>");
		expect(xml).toContain("<loc>https://www.glowra.com/a?b=1&amp;c=2</loc>\n    <lastmod>2026-11-30T08:00:00.000Z</lastmod>");
		expect(xml.trim().endsWith("</urlset>")).toBe(true);
		expect(xml.match(/<url>/g)).toHaveLength(2);
	});

	it("normalizes dates and rejects junk", () => {
		expect(toIsoDate("2026-04-18")).toBe("2026-04-18T00:00:00.000Z");
		expect(toIsoDate("")).toBeNull();
		expect(toIsoDate("nope")).toBeNull();
		expect(toIsoDate(null)).toBeNull();
	});
});
