const {
	MAX_SLUG_LENGTH,
	slugifyClinicName,
	clinicPath,
	parseClinicId,
	numericClinicRedirect,
} = require("./clinicSlug");

describe("slugifyClinicName", () => {
	it("lowercases and joins words with dashes", () => {
		expect(slugifyClinicName("Glow Med Spa")).toBe("glow-med-spa");
		expect(slugifyClinicName("  Glow   Med--Spa  ")).toBe("glow-med-spa");
	});

	it("handles ampersands, apostrophes, punctuation and accents", () => {
		expect(slugifyClinicName("Glow & Co. Med Spa")).toBe("glow-and-co-med-spa");
		expect(slugifyClinicName("Dr. Smith's Clinic")).toBe("dr-smiths-clinic");
		expect(slugifyClinicName("Dr. Smith’s Clinic")).toBe("dr-smiths-clinic");
		expect(slugifyClinicName("Clínica Estética – Miami, FL")).toBe("clinica-estetica-miami-fl");
		expect(slugifyClinicName("R.A.M. Plastic Surgery")).toBe("r-a-m-plastic-surgery");
		expect(slugifyClinicName("</script><b>x")).toBe("script-b-x");
	});

	it("returns an empty string when nothing usable is left", () => {
		expect(slugifyClinicName("")).toBe("");
		expect(slugifyClinicName("😀 ✨")).toBe("");
		expect(slugifyClinicName(null)).toBe("");
		expect(slugifyClinicName(undefined)).toBe("");
		expect(slugifyClinicName(42)).toBe("");
	});

	it("caps long names at a word boundary", () => {
		const long = "The Very Long Named Aesthetic And Plastic Surgery Center Of South Beach Miami Florida";
		const slug = slugifyClinicName(long);
		expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
		expect(long.toLowerCase().replace(/ /g, "-").startsWith(slug)).toBe(true);
		expect(slug.endsWith("-")).toBe(false);
	});
});

describe("clinicPath", () => {
	it("builds /clinic/{slug}-{id}", () => {
		expect(clinicPath(42, "Glow Med Spa")).toBe("/clinic/glow-med-spa-42");
		expect(clinicPath("42", "Glow Med Spa")).toBe("/clinic/glow-med-spa-42");
	});

	it("falls back to /clinic/{id} without a usable name", () => {
		expect(clinicPath(42)).toBe("/clinic/42");
		expect(clinicPath(42, "")).toBe("/clinic/42");
	});

	it("never builds a clinic URL from a bad id", () => {
		expect(clinicPath(undefined, "Glow")).toBe("/search");
		expect(clinicPath("../etc", "Glow")).toBe("/search");
		expect(clinicPath(0, "Glow")).toBe("/search");
	});

	it("round-trips through parseClinicId, including names that end in digits", () => {
		["Glow Med Spa", "Clinic 360", "1st Choice", "2024", ""].forEach((name) => {
			const param = clinicPath(77, name).replace("/clinic/", "");
			expect(parseClinicId(param)).toBe(77);
		});
	});
});

describe("parseClinicId", () => {
	it("reads the trailing id", () => {
		expect(parseClinicId("glow-med-spa-42")).toBe(42);
		expect(parseClinicId("42")).toBe(42);
		expect(parseClinicId("old-name-42/")).toBe(42);
	});

	it("rejects params without an id", () => {
		expect(parseClinicId("glow-med-spa")).toBeNull();
		expect(parseClinicId("glow42")).toBeNull();
		expect(parseClinicId("0")).toBeNull();
		expect(parseClinicId("")).toBeNull();
		expect(parseClinicId(undefined)).toBeNull();
	});
});

describe("numericClinicRedirect", () => {
	const map = { 42: "/clinic/glow-med-spa-42", 7: "/clinic/7", 9: "https://evil.example/" };

	it("maps a numeric URL to its slug URL", () => {
		expect(numericClinicRedirect("/clinic/42", map)).toBe("/clinic/glow-med-spa-42");
		expect(numericClinicRedirect("/clinic/42/", map)).toBe("/clinic/glow-med-spa-42");
		expect(numericClinicRedirect("/clinic/042", map)).toBe("/clinic/glow-med-spa-42");
	});

	it("lets everything else through", () => {
		expect(numericClinicRedirect("/clinic/43", map)).toBeNull();
		expect(numericClinicRedirect("/clinic/glow-med-spa-42", map)).toBeNull();
		expect(numericClinicRedirect("/clinic/7", map)).toBeNull();
		expect(numericClinicRedirect("/clinic/9", map)).toBeNull();
		expect(numericClinicRedirect("/clinic/42", null)).toBeNull();
	});
});
