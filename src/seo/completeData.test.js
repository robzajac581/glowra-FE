import { isCompleteDataClinic, pricedProcedureCount } from "./completeData";

const priced = (n) => Array.from({ length: n }, (_, i) => ({ procedureName: `P${i}`, price: 100 + i }));

const complete = (overrides = {}) => ({
	procedures: priced(3),
	rating: 4.6,
	photoUrl: "https://api.example.test/api/photos/proxy/1?size=medium",
	...overrides,
});

describe("complete-data bar", () => {
	it("accepts >=3 priced procedures + a photo", () => {
		expect(isCompleteDataClinic(complete())).toBe(true);
		expect(isCompleteDataClinic(complete({ photoUrl: null, photoCount: 2 }))).toBe(true);
	});

	it("needs at least 3 priced procedures; unpriced ones don't count", () => {
		expect(isCompleteDataClinic(complete({ procedures: priced(2) }))).toBe(false);
		const mixed = priced(2).concat([{ procedureName: "Free", price: 0 }, { procedureName: "TBD", price: null }]);
		expect(pricedProcedureCount({ procedures: mixed })).toBe(2);
		expect(isCompleteDataClinic(complete({ procedures: mixed }))).toBe(false);
		expect(isCompleteDataClinic(complete({ procedures: undefined }))).toBe(false);
	});

	it("needs a photo", () => {
		expect(isCompleteDataClinic(complete({ photoUrl: null }))).toBe(false);
		expect(isCompleteDataClinic(complete({ photoUrl: "  ", photoCount: 0 }))).toBe(false);
	});

	it("does not need a Google rating (GLO-146)", () => {
		expect(isCompleteDataClinic(complete({ rating: null }))).toBe(true);
		expect(isCompleteDataClinic(complete({ rating: 0 }))).toBe(true);
		expect(isCompleteDataClinic(complete({ rating: undefined }))).toBe(true);
	});

	it("is false for nothing", () => {
		expect(isCompleteDataClinic(null)).toBe(false);
		expect(isCompleteDataClinic({})).toBe(false);
	});
});
