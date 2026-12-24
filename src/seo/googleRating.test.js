import {
	MIN_GOOGLE_REVIEWS,
	shouldShowGoogleRating,
	visibleGoogleRating,
} from "./googleRating";
import { clinicDescription } from "./clinicSeo";
import { sortResults } from "../utils/searchUtils";

const { renderClinic } = require("../../scripts/lib/clinic-prerender");

describe("googleRating (GLO-147)", () => {
	it("uses a 10-review threshold", () => {
		expect(MIN_GOOGLE_REVIEWS).toBe(10);
	});

	it("shows a rating only with at least 10 reviews", () => {
		expect(shouldShowGoogleRating(4.8, 10)).toBe(true);
		expect(shouldShowGoogleRating(4.8, 132)).toBe(true);
		expect(shouldShowGoogleRating("4.2", "15")).toBe(true);
		expect(shouldShowGoogleRating(4.8, 9)).toBe(false);
		expect(shouldShowGoogleRating(4.8, 0)).toBe(false);
		expect(shouldShowGoogleRating(4.8, null)).toBe(false);
		expect(shouldShowGoogleRating(4.8, undefined)).toBe(false);
		expect(shouldShowGoogleRating(4.8, "")).toBe(false);
	});

	it("never shows a missing or zero rating", () => {
		expect(shouldShowGoogleRating(0, 200)).toBe(false);
		expect(shouldShowGoogleRating(null, 200)).toBe(false);
		expect(shouldShowGoogleRating(undefined, 200)).toBe(false);
		expect(shouldShowGoogleRating("abc", 200)).toBe(false);
	});

	it("returns the shown rating as a number, or null", () => {
		expect(visibleGoogleRating("4.5", 50)).toBe(4.5);
		expect(visibleGoogleRating(4.5, 5)).toBeNull();
	});
});

describe("hidden ratings elsewhere (GLO-147)", () => {
	const base = { clinicName: "Glow", city: "Miami", state: "FL", procedures: [] };

	it("leaves a hidden rating out of the meta description", () => {
		expect(clinicDescription({ ...base, rating: 4.9, reviewCount: 4 })).not.toMatch(/Rated/);
		expect(clinicDescription({ ...base, rating: 4.9, reviewCount: 40 })).toMatch(
			"Rated 4.9 on Google from 40 reviews."
		);
	});

	it("leaves a hidden rating out of the prerendered page and labels a shown one", () => {
		const page = (rating, reviewCount) =>
			renderClinic({ ...base, clinicId: 1, rating, reviewCount }, "https://www.glowra.com").body;
		expect(page(4.9, 4)).not.toMatch(/rating/i);
		expect(page(4.9, 132)).toMatch("4.9 Google rating (132 reviews)");
	});

	it("sorts a hidden rating as no rating", () => {
		const clinics = [
			{ clinicId: 1, rating: 5, reviewCount: 3 },
			{ clinicId: 2, rating: 4.1, reviewCount: 20 },
			{ clinicId: 3, rating: null, reviewCount: null },
		];
		expect(sortResults(clinics, "rating").map((c) => c.clinicId)).toEqual([2, 1, 3]);
		expect(() => sortResults(clinics, "reviewCount")).not.toThrow();
		expect(() => sortResults(clinics, "relevance")).not.toThrow();
	});
});
