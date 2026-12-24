const {
	formatPrice,
	isValidClinic,
	renderClinic,
	fillTemplate,
	clinicOutputPath,
} = require("../../scripts/lib/clinic-prerender");

const SITE = "https://www.glowra.com";

const clinic = (overrides = {}) => ({
	clinicId: 42,
	clinicName: "Glow & Co <Med Spa>",
	address: "1 Main Street",
	city: "Miami",
	state: "FL",
	zipCode: "33139",
	phone: "305-555-0100",
	website: "https://glow.example",
	latitude: 25.79,
	longitude: -80.13,
	rating: 4.7,
	reviewCount: 120,
	category: "Medical Spa",
	description: "A spa.",
	photoUrl: "https://api.example.test/api/photos/proxy/9?size=medium",
	procedures: [
		{ procedureId: 1, procedureName: "Botox", category: "Injectables", price: 12, priceUnit: "/unit" },
		{ procedureId: 2, procedureName: "Lip Filler", category: "Injectables", price: 650 },
		{ procedureId: 3, procedureName: "HydraFacial", category: "Skin", price: 1999.6 },
	],
	...overrides,
});

const TEMPLATE =
	'<html><head><title>Default</title><meta data-rh="true" name="description" content="d"/></head>' +
	'<body><div id="root"></div></body></html>';

describe("clinic prerender", () => {
	it("formats prices the way the clinic page does", () => {
		expect(formatPrice({ price: 12, priceUnit: "/unit" })).toBe("$12/unit+");
		expect(formatPrice({ price: 1999.6 })).toBe("$2,000+");
		expect(formatPrice({ price: 0 })).toBe("Price on request");
	});

	it("renders name, address, procedures and prices into the body", () => {
		const { body } = renderClinic(clinic(), SITE);
		expect(body).toContain("<h1>Glow &amp; Co &lt;Med Spa&gt;</h1>");
		expect(body).toContain("1 Main Street, Miami, FL 33139");
		expect(body).toContain("<td>Botox</td><td>$12/unit+</td>");
		expect(body).toContain("<td>HydraFacial</td><td>$2,000+</td>");
		expect(body).toContain("<h3>Injectables</h3>");
	});

	it("labels promotional prices, and only those (GLO-141)", () => {
		const row = (fields) =>
			renderClinic(clinic({ procedures: [{ procedureName: "Botox", price: 12, priceUnit: "/unit", ...fields }] }), SITE)
				.body.match(/<tr><td>Botox.*?<\/tr>/)[0];

		expect(row({ isPromotional: true })).toMatch(
			/<td>\$12\/unit\+ <span class="[^"]+" title="Promotional price: [^"]+">Promotional<\/span><\/td>/
		);
		// false: assessed as standard. Absent or null: not assessed.
		for (const fields of [{ isPromotional: false }, {}, { isPromotional: null }]) {
			expect(row(fields)).toBe("<tr><td>Botox</td><td>$12/unit+</td></tr>");
		}
		// No price to qualify.
		expect(row({ isPromotional: true, price: 0 })).toBe("<tr><td>Botox</td><td>Price on request</td></tr>");
	});

	it("writes a canonical URL, description and JSON-LD that cannot break out of the script tag", () => {
		const { head } = renderClinic(clinic({ clinicName: "</script><b>x" }), SITE);
		expect(head).toContain('<link data-rh="true" rel="canonical" href="https://www.glowra.com/clinic/script-b-x-42"/>');
		expect(head).not.toContain("</script><b>");
		const json = head.match(/<script[^>]*>(.*?)<\/script>/)[1];
		const schema = JSON.parse(json);
		expect(schema.address.postalCode).toBe("33139");
		expect(schema.makesOffer).toHaveLength(3);
		// GLO-99: Google's rating is not republished as structured data.
		expect(schema.aggregateRating).toBeUndefined();
		// The fixture's photo is on the paid proxy, so no image at all.
		expect(schema.image).toBeUndefined();
	});

	it("references the photo only in JSON-LD, never as an <img> the browser or build would load", () => {
		const { head, body } = renderClinic(clinic(), SITE);
		expect(body).not.toContain("<img");
		expect(head).not.toMatch(/og:image/);
	});

	it("drops a non-http website link", () => {
		const { body } = renderClinic(clinic({ website: "javascript:alert(1)" }), SITE);
		expect(body).not.toContain("javascript:");
	});

	it("rejects malformed records", () => {
		expect(isValidClinic(clinic())).toBe(true);
		expect(isValidClinic(clinic({ clinicId: "../etc" }))).toBe(false);
		expect(isValidClinic(clinic({ clinicName: "" }))).toBe(false);
		expect(isValidClinic(clinic({ procedures: null }))).toBe(false);
	});

	it("writes each clinic under its slug URL, matching the canonical (GLO-101)", () => {
		expect(clinicOutputPath(clinic())).toBe("clinic/glow-and-co-med-spa-42");
		const { head } = renderClinic(clinic(), SITE);
		expect(head).toContain('rel="canonical" href="https://www.glowra.com/clinic/glow-and-co-med-spa-42"');
		// A name with no usable characters falls back to the bare id.
		expect(clinicOutputPath(clinic({ clinicName: "😀" }))).toBe("clinic/42");
	});

	it("fills the CRA template, replacing default head tags", () => {
		const html = fillTemplate(TEMPLATE, renderClinic(clinic(), SITE));
		expect(html).not.toContain("<title>Default</title>");
		expect(html).not.toContain('content="d"');
		expect(html).toContain('<div id="root"><main data-prerendered-clinic="42">');
		expect(() => fillTemplate("<html></html>", { head: "", body: "" })).toThrow();
	});
});
