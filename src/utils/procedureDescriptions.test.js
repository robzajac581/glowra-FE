import { PROCEDURE_LIBRARY } from "../data/procedureLibrary";
import {
	findProcedureEntry,
	getProcedureDescription,
	normalizeProcedureName,
} from "./procedureDescriptions";

const idFor = (name) => findProcedureEntry(name)?.id ?? null;

describe("normalizeProcedureName", () => {
	it("strips accents, trademark symbols, case and punctuation", () => {
		expect(normalizeProcedureName("Juvéderm® Voluma XC")).toBe("juvederm voluma xc");
		expect(normalizeProcedureName("  Botox – Lip Flip / Perioral ")).toBe("botox lip flip perioral");
		expect(normalizeProcedureName(null)).toBe("");
	});
});

describe("procedure library data", () => {
	it("has unique ids and a 1–3 sentence description for every entry", () => {
		const ids = PROCEDURE_LIBRARY.map((entry) => entry.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const entry of PROCEDURE_LIBRARY) {
			expect(entry.label).toBeTruthy();
			expect(entry.match.length).toBeGreaterThan(0);
			const sentences = entry.description.split(/(?<=[.!?])\s+/).filter(Boolean);
			expect(sentences.length).toBeGreaterThanOrEqual(1);
			expect(sentences.length).toBeLessThanOrEqual(3);
		}
	});

	it("never promises outcomes", () => {
		for (const entry of PROCEDURE_LIBRARY) {
			expect(entry.description).not.toMatch(/\b(guarantee\w*|permanent results|risk-free|best|safe)\b/i);
		}
	});
});

describe("findProcedureEntry", () => {
	it.each([
		["Botox", "botox"],
		["BOTOX® Cosmetic", "botox"],
		["Botox 20 units", "botox"],
		["Breast Reduction", "breast-reduction"],
		["Liposuction/Lipoplasty", "liposuction"],
		["Lipo 360", "liposuction"],
		["Tummy Tuck (Abdominoplasty)", "tummy-tuck"],
		["HydraFacial Deluxe", "hydrafacial"],
		["Morpheus8 RF Microneedling", "rf-microneedling"],
		["Microneedling with PRP", "microneedling"],
		["Brazilian Butt Lift (BBL)", "brazilian-butt-lift"],
		["Eyelid Surgery (upper & lower)", "blepharoplasty"],
	])("matches %s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});

	it("lets a specific entry beat a broader one", () => {
		expect(idFor("Botox Lip Flip")).toBe("lip-flip");
		expect(idFor("Juvederm Lip Filler")).toBe("lip-filler");
		expect(idFor("Breast Augmentation with Lift")).toBe("breast-augmentation-lift");
		expect(idFor("Male Breast Reduction")).toBe("gynecomastia");
		expect(idFor("Dermal Fillers")).toBe("dermal-filler");
	});

	it("falls back to the group entry when several brands are listed together", () => {
		expect(idFor("Botox / Dysport")).toBe("neurotoxin");
		expect(idFor("HA Filler (Juvederm/Restylane)")).toBe("dermal-filler");
		expect(idFor("Cheek / Jawline Filler")).toBe("dermal-filler");
	});

	it("does not confuse BroadBand Light with a Brazilian butt lift", () => {
		expect(idFor("BBL Forever Young")).toBe("ipl");
		expect(idFor("BBL Photofacial")).toBe("ipl");
		expect(idFor("Skinny BBL")).toBe("brazilian-butt-lift");
	});

	it("skips surgical entries for non-surgical names", () => {
		expect(idFor("Non-Surgical Breast Lift")).toBeNull();
		expect(idFor("Non-Surgical Rhinoplasty")).toBe("non-surgical-rhinoplasty");
	});

	it("returns null for unknown, area-only or ambiguous combined names", () => {
		expect(idFor("Underarms")).toBeNull();
		expect(idFor("Tummy Tuck And BBL")).toBeNull();
		expect(idFor("Something Completely New")).toBeNull();
		expect(idFor("")).toBeNull();
		expect(idFor(undefined)).toBeNull();
	});
});

// Review of PR #14: each of these used to resolve to the wrong explainer. A
// wrong description is worse than none, so most now expect null or a
// narrower entry.
describe("regression: names that used to get the wrong description", () => {
	it.each([
		// "Lipo" injections are not liposuction
		["Lipo C Injection", "vitamin-injection"],
		["Lipo-Mino Shot", "vitamin-injection"],
		["LIPO B/MICC", "vitamin-injection"],
		["Lipo Dissolve", "mesotherapy"],
		// BBL with laser lipo is still a Brazilian butt lift, not IPL
		["Brazilian Butt Lift (BBL) with Laser Lipo", "brazilian-butt-lift"],
		// narrowed facelift / body-lift patterns
		["Deep Plane Neck Lift", "neck-lift"],
		["Deep Plane Facelift", "facelift"],
		["Tummy Tuck after weight loss", "tummy-tuck"],
		["Body Contouring after weight loss", "body-lift"],
		// mammaplasty wording
		["Augmentation Mammaplasty", "breast-augmentation"],
		["Reduction Mammoplasty", "breast-reduction"],
		// nose jobs done with filler
		["Non-Surgical Nose Job (Filler)", "non-surgical-rhinoplasty"],
		["Liquid Nose Job", "non-surgical-rhinoplasty"],
		// injectable or thread "lifts" are not surgery
		["Botox Brow Lift", "botox"],
		["PDO Threads Facelift", "thread-lift"],
		// real context still matches
		["PDO Thread Lift", "thread-lift"],
		["LED Light Therapy", "led-therapy"],
		["IV Hydration Drip", "iv-therapy"],
		["Beauty Boost IV", "iv-therapy"],
		["Under Eye Filler", "under-eye-filler"],
		["Breast Implant Removal & Breast Lift", null],
	])("%s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});

	it.each([
		"Non-Surgical Lip Lift",
		"Non-Surgical Chin Augmentation",
		"Non-Surgical Labiaplasty",
		"Non-Surgical Otoplasty",
		"Non-Surgical Buccal Fat Removal",
		"Non-Invasive Cheek Implants",
		"Non-Surgical Panniculectomy",
		"Non-Surgical Facelift",
		"Under Eye Bag Removal",
		"Thread Vein Removal",
		"Nurse-led Consultation",
		"Stage IV",
		"Mammoplasty",
		"Rhinophyma Treatment",
		"Blepharospasm Consult",
		"Liquid Facelift",
		"Contraceptive Implant Removal",
		"Nd-Yag Laser Spider Vein Removal",
		"Vascular Lesion Treatment",
		"Neck Rejuvenation Treatment",
	])("%s -> no description", (name) => {
		expect(idFor(name)).toBeNull();
	});

	it("flags every surgery entry as surgical", () => {
		const surgical = new Set(PROCEDURE_LIBRARY.filter((e) => e.surgical).map((e) => e.id));
		for (const id of [
			"lip-lift",
			"chin-implant",
			"labiaplasty",
			"otoplasty",
			"buccal-fat-removal",
			"cheek-implants",
			"panniculectomy",
			"vaginoplasty",
			"septoplasty",
			"hair-transplant",
			"breast-implant-removal",
			"breast-revision",
		]) {
			expect(surgical.has(id)).toBe(true);
		}
	});
});

// Review round 2 of PR #14 (GLO-131, option A): more names that got the
// wrong explainer. When unsure, show nothing.
describe("regression round 2: non-surgical look-alikes get no wrong explainer", () => {
	it.each([
		// "lipo" devices and aftercare are not liposuction surgery
		["Lipo Cavitation", null],
		["Post-Lipo Lymphatic Massage", null],
		["Laser Lipo", null],
		["Lipo Laser", null],
		["Radiofrequency Lipo", null],
		["Lipo Garment", null],
		["Lipo Foam & Board", null],
		["Post-op Care Lipo", null],
		// IV sedation / ketamine infusions are not vitamin drips
		["IV Sedation", null],
		["Sedation (IV)", null],
		["Ketamine IV Infusion", null],
		// non-laser hair removal and hair-growth lasers
		["Electrolysis", null],
		["Electrolysis Hair Removal", null],
		["Hair Removal - Waxing", null],
		["Sugaring Hair Removal", null],
		["Laser Hair Growth Therapy", null],
		// skincare and massage look-alikes
		["Hyaluronic Acid Serum", null],
		["Buccal Massage", null],
		["Peel-Off Mask", null],
		["Vampire Facial", null],
		// plural filler dissolving is Hylenex, not dermal filler
		["Fillers Dissolving", "hylenex"],
		// real procedures still match
		["Liposuction", "liposuction"],
		["Smart Lipo", "liposuction"],
		["VASER Lipo Abdomen", "liposuction"],
		["IV Vitamin C", "iv-therapy"],
		["NAD+ IV Drip", "iv-therapy"],
		["Laser Hair Removal Full Body", "laser-hair-removal"],
		["Buccal Fat Removal", "buccal-fat-removal"],
		["VI Peel", "chemical-peel"],
		["Hyaluronic Acid Filler", "dermal-filler"],
	])("%s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});
});

// Review round 3 of PR #14: more look-alikes.
describe("regression round 3: look-alikes get no wrong explainer", () => {
	it.each([
		// sweat treatments that are not Botox
		["miraDry Sweat Reduction", null],
		["Laser Sweat Reduction", null],
		["Sweat Gland Removal", null],
		// carbon laser "peel" is not an acid peel
		["Hollywood Carbon Peel", null],
		["Carbon Laser Peel", "laser-resurfacing"],
		// moles, cysts and lesions without removal wording
		["Pigmented Lesion Treatment", null],
		["Acne Cyst Injection", null],
		["Mole Check", null],
		["Laser Mole Removal", null],
		// lip surgery is not lip filler
		["Lip Augmentation Surgery", null],
		["Lip Implants", null],
		["Permanent Lip Augmentation", null],
		["Lip Augmentation with Fat", null],
		["Fat Transfer to Lips", "fat-transfer"],
		// less common
		["Eyelid Lift with Plasma Pen", null],
		["Laser Eyelid Lift", null],
		["Laser Skin Tightening", "skin-tightening"],
		["Hair Removal Cream", null],
		["Fitzpatrick IV", null],
		["Skin Type IV Laser", null],
		// real procedures still match
		["Botox for Sweating", "hyperhidrosis"],
		["Hyperhidrosis Botox", "hyperhidrosis"],
		["Underarm Sweating - Botox", "hyperhidrosis"],
		["VI Peel", "chemical-peel"],
		["Glycolic Peel", "chemical-peel"],
		["Mole Removal", "skin-lesion-removal"],
		["Cyst Removal", "skin-lesion-removal"],
		["Skin Tag Removal", "skin-lesion-removal"],
		["Excision of Lesion", "skin-lesion-removal"],
		["Lip Filler", "lip-filler"],
		["Lip Augmentation", "lip-filler"],
		["Blepharoplasty", "blepharoplasty"],
		["Laser Blepharoplasty", "blepharoplasty"],
		["Upper Eyelid Lift", "blepharoplasty"],
		["IV Vitamin C", "iv-therapy"],
		["Hangover IV", "iv-therapy"],
		["Laser Hair Removal", "laser-hair-removal"],
		["CO2 Laser Resurfacing", "laser-resurfacing"],
	])("%s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});
});

// Review round 4 of PR #14.
describe("regression round 4: eyelid, combos, toxin for sweat, implant removal", () => {
	it.each([
		// non-surgical eyelid treatments are not eyelid surgery (they get the
		// generic treatment's explainer, or nothing)
		["Eyelid Filler", "dermal-filler"],
		["Eyelid PRP", "prp"],
		["Eyelid Skin Tightening", "skin-tightening"],
		["Eyelid Rejuvenation", null],
		["Blepharoplasty", "blepharoplasty"],
		["Upper Eyelid Lift", "blepharoplasty"],
		["Laser Blepharoplasty", "blepharoplasty"],
		["Upper Eyelids", "blepharoplasty"],
		["Lower Eyelid Fat Repositioning", "blepharoplasty"],
		// a specific match no longer hides an unrelated generic one: combos
		// stay ambiguous
		["Botox and Filler", null],
		["Botox + Filler", null],
		["Botox & Dermal Filler Package", null],
		["Liposuction and Facial", null],
		// related generic entries are still covered
		["Microneedling with PRP", "microneedling"],
		["Microneedling for Acne Scars", "microneedling"],
		["Fractional Laser for Acne Scars", "laser-resurfacing"],
		["Renuvion Skin Tightening", "renuvion"],
		["FaceTite Skin Tightening", "rf-assisted-lipo"],
		["Juvederm Filler", "juvederm"],
		["Lip Filler", "lip-filler"],
		["PRP Hair Restoration", "prp-hair"],
		// toxin for sweat glands is the sweating explainer, never the wrinkle one
		["Botox Sweat Gland", "hyperhidrosis"],
		["Tox for sweat glands", "hyperhidrosis"],
		["miraDry Sweat Reduction", null],
		["Laser Sweat Reduction", null],
		["Botox Laser Sweat Treatment", null],
		["Sweat Gland Removal", null],
		// implant removal elsewhere in the body is not a breast explant
		["Glute Implant Removal", null],
		["Lip Implant Removal", null],
		["Dental Implant Removal", null],
		["Breast Implant Removal", "breast-implant-removal"],
		["Implant Removal", "breast-implant-removal"],
		["Explant with Capsulectomy", "breast-implant-removal"],
	])("%s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});
});

describe("regression round 5: underarm toxin, BroadBand Light by area, facial add-ons", () => {
	it.each([
		["Underarm Botox", "hyperhidrosis"],
		["Axillary Botox", "hyperhidrosis"],
		["Botox Underarms", "hyperhidrosis"],
		["Palm Botox", "hyperhidrosis"],
	])("toxin in a sweating area: %s -> %s, never the wrinkle text", (name, id) => {
		expect(idFor(name)).toBe(id);
	});

	it.each([
		["BBL Neck", "ipl"],
		["Face BBL", "ipl"],
		["BBL Chest", "ipl"],
		["Hands BBL", "ipl"],
	])("BroadBand Light by area: %s -> %s, never the butt lift", (name, id) => {
		expect(idFor(name)).toBe(id);
	});

	it("still reads a plain or lipo BBL as the butt lift", () => {
		expect(idFor("BBL")).toBe("brazilian-butt-lift");
		expect(idFor("BBL with neck lipo")).toBe("brazilian-butt-lift");
	});

	it.each([
		["LED Facial", "led-therapy"],
		["Dermaplaning Facial", "dermaplaning"],
		["Chemical Peel Facial", "chemical-peel"],
		["Hydra Facial", "hydrafacial"],
	])("a named facial keeps its own explainer: %s -> %s", (name, id) => {
		expect(idFor(name)).toBe(id);
	});
});

describe("getProcedureDescription", () => {
	it("returns the library label and description", () => {
		expect(getProcedureDescription("Botox")).toEqual({
			id: "botox",
			label: "Botox",
			description: expect.stringContaining("injection"),
		});
	});

	it("returns null when there is no entry", () => {
		expect(getProcedureDescription("Underarms")).toBeNull();
	});

	it("prefers an override keyed by entry id or normalized name", () => {
		expect(
			getProcedureDescription("Botox 20 units", { overrides: { botox: "Clinic text." } }).description
		).toBe("Clinic text.");
		expect(
			getProcedureDescription("House Special", { overrides: { "house special": "Our own treatment." } })
		).toEqual({ id: null, label: "House Special", description: "Our own treatment." });
	});
});
