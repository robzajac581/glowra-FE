import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SearchResultCard from "../pages/search/components/SearchResultCard";
import LocalDoctorsCard from "../pages/home/components/LocalDoctorsCard";
import ClinicBanner from "../pages/clinic/components/ClinicBanner";

// GLO-147: a Google rating shows only with >=10 reviews, labelled "Google rating",
// and a clinic without one shows no placeholder.
const inRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

const searchClinic = (overrides) => ({
	clinicId: 1,
	clinicName: "Glow Med Spa",
	city: "Miami",
	state: "FL",
	procedures: [],
	...overrides,
});

describe("SearchResultCard rating", () => {
	it("shows a labelled Google rating with enough reviews", () => {
		inRouter(<SearchResultCard clinic={searchClinic({ rating: 4.8, reviewCount: 132 })} />);
		expect(screen.getByText("Google rating")).toBeTruthy();
		expect(screen.getByText("4.8")).toBeTruthy();
		expect(screen.getByText("132 reviews")).toBeTruthy();
	});

	it.each([
		[4.8, 9],
		[4.8, null],
		[null, null],
	])("shows nothing for rating %p with %p reviews", (rating, reviewCount) => {
		inRouter(<SearchResultCard clinic={searchClinic({ rating, reviewCount })} />);
		expect(screen.queryByText(/google rating/i)).toBeNull();
		expect(screen.queryByText(/reviews/i)).toBeNull();
		expect(screen.queryByText(/no reviews yet/i)).toBeNull();
	});
});

describe("LocalDoctorsCard rating", () => {
	const doctor = (overrides) => ({ clinicId: 1, clinicName: "Glow", city: "Miami", state: "FL", ...overrides });

	it("shows a labelled Google rating with enough reviews", () => {
		inRouter(<LocalDoctorsCard clinic={doctor({ rating: 4.76, reviewCount: 1200 })} />);
		expect(screen.getByText(/4\.8/)).toBeTruthy();
		expect(screen.getByText(/Google rating \(1,200 reviews\)/)).toBeTruthy();
	});

	it("hides a rating with fewer than 10 reviews", () => {
		inRouter(<LocalDoctorsCard clinic={doctor({ rating: 5, reviewCount: 2 })} />);
		expect(screen.queryByText(/reviews\)/)).toBeNull();
		expect(screen.queryByText(/google rating/i)).toBeNull();
	});
});

describe("ClinicBanner rating", () => {
	const info = (overrides) => ({ clinicId: 1, clinicName: "Glow Med Spa", ...overrides });

	it("shows a labelled Google rating with enough reviews", () => {
		inRouter(<ClinicBanner clinicInfo={info({ googleRating: 4.6, googleReviewCount: 45 })} providers={[]} />);
		expect(screen.getAllByText(/Google rating \(45 reviews\)/).length).toBeGreaterThan(0);
	});

	it("hides a rating with fewer than 10 reviews", () => {
		inRouter(<ClinicBanner clinicInfo={info({ googleRating: 5, googleReviewCount: 3 })} providers={[]} />);
		expect(screen.queryByText(/google rating/i)).toBeNull();
		expect(screen.queryByText(/reviews\)/)).toBeNull();
	});
});
