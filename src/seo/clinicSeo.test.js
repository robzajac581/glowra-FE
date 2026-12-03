const {
	safeImageUrl,
	clinicTitle,
	clinicDescription,
	clinicSeo,
	normalizeClinicFromApi,
	safeJson,
} = require("./clinicSeo");
const { renderClinic } = require("../../scripts/lib/clinic-prerender");

const SITE = "https://www.glowra.com";

const clinic = (overrides = {}) => ({
	clinicId: 42,
	clinicName: "Glow Med Spa",
	address: "1 Main Street",
	city: "Miami",
	state: "FL",
	zipCode: "33139",
	phone: "305-555-0100",
	latitude: 25.790654,
	longitude: -80.130045,
	rating: 4.7,
	reviewCount: 120,
	photoUrl: "https://lh3.googleusercontent.com/p/abc=w800",
	procedures: [
		{ procedureName: "Botox", category: "Injectables", price: 12, priceUnit: "/unit" },
		{ procedureName: "Lip Filler", category: "Injectables", price: 650 },
		{ procedureName: "HydraFacial", category: "Skin", price: 199 },
		{ procedureName: "Consult", category: "Other", price: 0 },
	],
	...overrides,
});

/**
 * Local stand-in for Google's Rich Results Test (GLO-99). Checks the fields
 * Google documents for LocalBusiness (required: name, address) plus the
 * schema.org shapes we rely on for Offer and GeoCoordinates, and Glowra's own
 * rules (no proxy images, no aggregated Google rating).
 * https://developers.google.com/search/docs/appearance/structured-data/local-business
 *
 * @returns {string[]} errors; empty means valid
 */
const validateLocalBusiness = (schema) => {
	const errors = [];
	const isStr = (v) => typeof v === "string" && v.trim() !== "";
	if (schema["@context"] !== "https://schema.org") errors.push("@context");
	if (!["MedicalBusiness", "MedicalClinic"].includes(schema["@type"])) errors.push("@type");
	if (!isStr(schema.name)) errors.push("name (required)");
	const a = schema.address;
	if (!a || a["@type"] !== "PostalAddress") errors.push("address (required)");
	else {
		for (const k of ["streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry"]) {
			if (!isStr(a[k])) errors.push(`address.${k}`);
		}
	}
	if (!/^https:\/\//.test(schema.url || "")) errors.push("url must be absolute https");
	if (schema.geo) {
		const { latitude, longitude } = schema.geo;
		if (schema.geo["@type"] !== "GeoCoordinates") errors.push("geo.@type");
		if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) errors.push("geo range");
	}
	if (schema.priceRange !== undefined && !(isStr(schema.priceRange) && schema.priceRange.length < 100)) {
		errors.push("priceRange must be < 100 chars");
	}
	if (schema.image !== undefined && (!/^https?:\/\//.test(schema.image) || /photos\/proxy/.test(schema.image))) {
		errors.push("image must be a direct, non-proxy URL");
	}
	if (schema.aggregateRating !== undefined) errors.push("aggregateRating: Google ratings must not be republished");
	for (const [i, o] of (schema.makesOffer || []).entries()) {
		if (o["@type"] !== "Offer") errors.push(`makesOffer[${i}].@type`);
		if (!(typeof o.price === "number" && o.price > 0)) errors.push(`makesOffer[${i}].price`);
		if (!/^[A-Z]{3}$/.test(o.priceCurrency || "")) errors.push(`makesOffer[${i}].priceCurrency`);
		if (!o.itemOffered || !isStr(o.itemOffered.name)) errors.push(`makesOffer[${i}].itemOffered.name`);
	}
	return errors;
};

describe("clinic SEO (GLO-99)", () => {
	it("builds a unique title and description with procedures and place", () => {
		expect(clinicTitle(clinic())).toBe("Glow Med Spa – Miami, FL | Prices for Botox, Lip Filler | Glowra");
		expect(clinicTitle(clinic({ city: "", state: "", procedures: [] }))).toBe(
			"Glow Med Spa | Prices & Reviews | Glowra"
		);
		expect(clinicDescription(clinic())).toBe(
			"Compare prices for 4 procedures at Glow Med Spa in Miami, FL, including Botox, Lip Filler, HydraFacial." +
				" Rated 4.7 on Google from 120 reviews."
		);
	});

	it("produces JSON-LD that passes the local rich-results check", () => {
		const { url, schema } = clinicSeo(clinic(), SITE);
		expect(url).toBe("https://www.glowra.com/clinic/glow-med-spa-42");
		expect(validateLocalBusiness(schema)).toEqual([]);
		expect(schema.geo).toEqual({ "@type": "GeoCoordinates", latitude: 25.790654, longitude: -80.130045 });
		expect(schema.telephone).toBe("305-555-0100");
		expect(schema.image).toBe("https://lh3.googleusercontent.com/p/abc=w800");
		expect(schema.priceRange).toBe("$12-$650");
	});

	it("emits one Offer per priced procedure, with the unit and 'from' price", () => {
		const { schema } = clinicSeo(clinic(), SITE);
		expect(schema.makesOffer).toHaveLength(3);
		expect(schema.makesOffer[0]).toEqual({
			"@type": "Offer",
			itemOffered: { "@type": "Service", name: "Botox", category: "Injectables" },
			price: 12,
			priceCurrency: "USD",
			priceSpecification: {
				"@type": "UnitPriceSpecification",
				minPrice: 12,
				priceCurrency: "USD",
				unitText: "unit",
			},
		});
	});

	it("never puts the paid photo proxy, a Places photo URL or a keyed URL in JSON-LD", () => {
		expect(safeImageUrl("https://api.glowra.com/api/photos/proxy/9?size=medium")).toBeNull();
		expect(safeImageUrl("http://localhost:3001/api/photos/proxy/9")).toBeNull();
		expect(safeImageUrl("https://maps.googleapis.com/maps/api/place/photo?photoreference=x")).toBeNull();
		expect(safeImageUrl("https://cdn.example.com/a.jpg?key=SECRET")).toBeNull();
		expect(safeImageUrl("javascript:alert(1)")).toBeNull();
		expect(safeImageUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
		const { schema } = clinicSeo(clinic({ photoUrl: "https://x.test/api/photos/proxy/1?size=medium" }), SITE);
		expect(schema.image).toBeUndefined();
	});

	it("drops geo at 0,0 and missing optional fields without failing validation", () => {
		const { schema } = clinicSeo(clinic({ latitude: 0, longitude: 0, phone: null, photoUrl: null }), SITE);
		expect(schema.geo).toBeUndefined();
		expect(schema.telephone).toBeUndefined();
		expect(validateLocalBusiness(schema)).toEqual([]);
	});

	it("gives the client page the same head as the prerendered HTML", () => {
		const clinicInfo = {
			clinicId: 42,
			clinicName: "Glow Med Spa",
			address: "1 Main Street",
			city: "Miami",
			state: "FL",
			zipCode: "33139",
			phone: "305-555-0100",
			latitude: 25.790654,
			longitude: -80.130045,
			rating: 4.7,
			reviewCount: 120,
			photo: "https://lh3.googleusercontent.com/p/abc=w800",
		};
		const grouped = {
			Injectables: {
				categoryId: 1,
				procedures: [
					{ id: 1, name: "Botox", price: 12, priceUnit: "/unit" },
					{ id: 2, name: "Lip Filler", price: 650 },
				],
			},
			Skin: { categoryId: 2, procedures: [{ id: 3, name: "HydraFacial", price: 199 }] },
			Other: { categoryId: 3, procedures: [{ id: 4, name: "Consult", price: 0 }] },
		};
		const client = clinicSeo(normalizeClinicFromApi(clinicInfo, grouped), SITE);
		const prerendered = clinicSeo(clinic(), SITE);
		expect(client).toEqual(prerendered);

		const { head } = renderClinic(clinic(), SITE);
		expect(head).toContain(`<script data-rh="true" type="application/ld+json">${safeJson(client.schema)}</script>`);
	});

	it("escapes < so JSON-LD cannot close its script tag", () => {
		expect(safeJson({ name: "</script>" })).toBe('{"name":"\\u003c/script>"}');
	});
});
