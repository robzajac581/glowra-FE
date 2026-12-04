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
