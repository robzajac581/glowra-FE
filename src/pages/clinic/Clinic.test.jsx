import React from "react";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Clinic from "./Clinic";

// Only the head is under test (GLO-99); stub the page body and analytics.
jest.mock("../../config/analytics", () => ({ captureEvent: jest.fn() }));
jest.mock("../../components/Layout", () => ({ children }) => <div>{children}</div>);
const stub = () => () => null;
jest.mock("./components/About", () => stub());
jest.mock("./components/ClinicBanner", () => stub());
jest.mock("./components/ClinicProcedures", () => stub());
jest.mock("./components/ClinicRightSidebar", () => stub());
jest.mock("./components/Gallery", () => stub());
jest.mock("./components/Location", () => stub());
jest.mock("./components/ReviewsForCosmetics", () => stub());
jest.mock("./components/WorkingHours", () => stub());

const CLINIC = {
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
	photo: null,
};
const PROCEDURES = {
	Injectables: { categoryId: 1, procedures: [{ id: 1, name: "Botox", price: 12, priceUnit: "/unit" }] },
	Skin: { categoryId: 2, procedures: [{ id: 3, name: "HydraFacial", price: 199 }] },
};
const PHOTOS = { photos: [{ url: "https://api.example.test/api/photos/proxy/9?size=large" }] };

const json = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

beforeEach(() => {
	global.fetch = jest.fn((url) => {
		if (url.endsWith("/procedures")) return json(PROCEDURES);
		if (url.endsWith("/providers")) return json({ providers: [] });
		if (url.endsWith("/photos")) return json(PHOTOS);
		return json(CLINIC);
	});
});

afterEach(() => {
	delete global.fetch;
});

it("writes the clinic's title, description, canonical and JSON-LD into the head", async () => {
	render(
		<HelmetProvider>
			<MemoryRouter initialEntries={["/clinic/42"]}>
				<Routes>
					<Route path="/clinic/:id" element={<Clinic />} />
				</Routes>
			</MemoryRouter>
		</HelmetProvider>
	);

	await waitFor(() =>
		expect(document.title).toBe("Glow Med Spa – Miami, FL | Prices for Botox, HydraFacial | Glowra")
	);
	expect(document.head.querySelector('meta[name="description"]').getAttribute("content")).toMatch(
		/^Compare prices for 2 procedures at Glow Med Spa in Miami, FL/
	);
	expect(document.head.querySelector('link[rel="canonical"]').getAttribute("href")).toBe(
		"https://www.glowra.com/clinic/42"
	);

	const schema = JSON.parse(document.head.querySelector('script[type="application/ld+json"]').textContent);
	expect(schema["@type"]).toBe("MedicalBusiness");
	expect(schema.address.streetAddress).toBe("1 Main Street");
	expect(schema.makesOffer.map((o) => [o.itemOffered.name, o.price])).toEqual([
		["Botox", 12],
		["HydraFacial", 199],
	]);
	expect(schema.aggregateRating).toBeUndefined();
	// The /photos endpoint only has proxy URLs; none may reach JSON-LD.
	expect(JSON.stringify(schema)).not.toContain("photos/proxy");
});
