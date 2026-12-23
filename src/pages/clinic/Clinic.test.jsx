import React from "react";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Clinic from "./Clinic";
import { captureStaticContent } from "../../prerender/staticContent";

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

const CurrentPath = () => {
	const location = useLocation();
	return <div data-testid="path">{`${location.pathname}${location.search}${location.hash}`}</div>;
};

const renderAt = (path) =>
	render(
		<HelmetProvider>
			<MemoryRouter initialEntries={[path]}>
				<Routes>
					<Route
						path="/clinic/:id"
						element={
							<>
								<Clinic />
								<CurrentPath />
							</>
						}
					/>
				</Routes>
			</MemoryRouter>
		</HelmetProvider>
	);

const clinicInfoCalls = () => global.fetch.mock.calls.filter(([url]) => /\/api\/clinics\/42$/.test(url));

it("redirects a numeric URL to the slug URL, keeping query and hash (GLO-101)", async () => {
	const { getByTestId } = renderAt("/clinic/42?ref=x#reviews");
	await waitFor(() => expect(getByTestId("path").textContent).toBe("/clinic/glow-med-spa-42?ref=x#reviews"));
	// The id did not change, so the data is not fetched twice.
	expect(clinicInfoCalls()).toHaveLength(1);
});

it("redirects an old slug to the current one by trailing id", async () => {
	const { getByTestId } = renderAt("/clinic/old-name-42");
	await waitFor(() => expect(getByTestId("path").textContent).toBe("/clinic/glow-med-spa-42"));
	expect(clinicInfoCalls()).toHaveLength(1);
});

it("does not fetch anything for a clinic URL without an id", async () => {
	const { getByRole } = renderAt("/clinic/no-id-here");
	await waitFor(() => expect(getByRole("alert").textContent).toContain("Clinic not found"));
	expect(global.fetch).not.toHaveBeenCalled();
});

it("writes the clinic's title, description, canonical and JSON-LD into the head", async () => {
	renderAt("/clinic/glow-med-spa-42");

	await waitFor(() =>
		expect(document.title).toBe("Glow Med Spa – Miami, FL | Prices for Botox, HydraFacial | Glowra")
	);
	expect(document.head.querySelector('meta[name="description"]').getAttribute("content")).toMatch(
		/^Compare prices for 2 procedures at Glow Med Spa in Miami, FL/
	);
	expect(document.head.querySelector('link[rel="canonical"]').getAttribute("href")).toBe(
		"https://www.glowra.com/clinic/glow-med-spa-42"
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

// GLO-135: noindex is decided on the server (middleware.js) from the live
// sitemap rule. The page itself never adds a robots meta, so neither a thin
// clinic nor a failed API call in the browser can hide a page on its own.
describe("no client-side noindex (GLO-135)", () => {
	const robots = () => document.head.querySelector('meta[name="robots"]');
	const mockFetch = ({ procedures = PROCEDURES, photos = PHOTOS, clinic = CLINIC, failAll = false } = {}) => {
		global.fetch = jest.fn((url) => {
			if (failAll) return Promise.resolve({ ok: false, status: 500 });
			if (url.endsWith("/procedures")) return json(procedures);
			if (url.endsWith("/providers")) return json({ providers: [] });
			if (url.endsWith("/photos")) return json(photos);
			return json(clinic);
		});
	};
	// Helmet leaves the last title behind between tests, so clear it.
	beforeEach(() => {
		document.title = "";
	});

	it("adds no robots meta for a thin clinic", async () => {
		mockFetch({ photos: { photos: [] }, clinic: { ...CLINIC, rating: 0 } });
		renderAt("/clinic/glow-med-spa-42");
		await waitFor(() => expect(document.title).toMatch(/Glow Med Spa/));
		expect(robots()).toBeNull();
	});

	it("adds no robots meta when the API calls fail", async () => {
		mockFetch({ failAll: true });
		renderAt("/clinic/glow-med-spa-42");
		await waitFor(() => expect(document.body.textContent).toMatch(/Failed to load clinic data/));
		expect(robots()).toBeNull();
	});
});

// GLO-136: Google flagged sitemap pages as soft 404s. The server sends real
// content; a slow or failed API call must not replace it with a spinner or an
// error message.
describe("keeps the prerendered content (GLO-136)", () => {
	const PATH = "/clinic/glow-med-spa-42";
	const STATIC = "<main data-prerendered-clinic=\"42\"><h1>Glow Med Spa</h1><p>Static price list</p></main>";
	const prerendered = (body, path = PATH) => {
		const html =
			`<html><head><title>Glow Med Spa static title</title>` +
			`<meta name="description" content="Static description"></head>` +
			`<body><div id="root">${body}</div></body></html>`;
		captureStaticContent(new DOMParser().parseFromString(html, "text/html"), path);
	};
	const failApi = () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 500 }));
	};
	beforeEach(() => {
		document.title = "";
	});
	afterEach(() => prerendered(""));

	it("shows it while the API has not answered", () => {
		prerendered(STATIC);
		global.fetch = jest.fn(() => new Promise(() => {}));
		const { getByText } = renderAt(PATH);
		expect(getByText("Static price list")).toBeTruthy();
	});

	it("still shows it, with its title and no error message, when the API fails", async () => {
		prerendered(STATIC);
		failApi();
		const { getByText, getByRole, queryByRole } = renderAt(PATH);
		await waitFor(() => expect(getByRole("status")).toBeTruthy());
		expect(getByText("Static price list")).toBeTruthy();
		expect(queryByRole("alert")).toBeNull();
		expect(document.body.textContent).not.toMatch(/error|failed/i);
		await waitFor(() => expect(document.title).toBe("Glow Med Spa static title"));
		expect(document.head.querySelector('meta[name="description"]').getAttribute("content")).toBe(
			"Static description"
		);
	});

	it("is replaced by the live page once the API answers", async () => {
		prerendered(STATIC);
		const { queryByText } = renderAt(PATH);
		expect(queryByText("Static price list")).toBeTruthy();
		await waitFor(() => expect(queryByText("Static price list")).toBeNull());
		await waitFor(() => expect(document.title).toMatch(/Prices for Botox/));
	});

	it("is never shown for a different clinic", async () => {
		prerendered(STATIC, "/clinic/other-clinic-7");
		failApi();
		const { getByRole, queryByText } = renderAt(PATH);
		await waitFor(() => expect(getByRole("alert").textContent).toContain("Failed to load"));
		expect(queryByText("Static price list")).toBeNull();
	});

	it("does not keep the 404 page's content (same body as scripts/write-404.js)", async () => {
		prerendered('<main><h1>Page not found</h1><p><a href="/">Go to the Glowra home page</a></p></main>');
		failApi();
		const { getByRole, queryByRole, queryByText } = renderAt(PATH);
		await waitFor(() => expect(getByRole("alert").textContent).toContain("Failed to load"));
		expect(queryByText("Page not found")).toBeNull();
		expect(queryByRole("status")).toBeNull();
	});

	it("says the clinic is not found when the API answers 404, instead of old prices", async () => {
		prerendered(STATIC);
		global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 404 }));
		const { getByRole, queryByText } = renderAt(PATH);
		await waitFor(() => expect(getByRole("alert").textContent).toContain("Clinic not found."));
		expect(queryByText("Static price list")).toBeNull();
	});

	it("keeps it when the network request itself fails", async () => {
		prerendered(STATIC);
		global.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch")));
		const { getByRole, getByText } = renderAt(PATH);
		await waitFor(() => expect(getByRole("status")).toBeTruthy());
		expect(getByText("Static price list")).toBeTruthy();
	});

	it("matches a trailing slash and ignores an empty page shell", async () => {
		prerendered(STATIC, `${PATH}/`);
		global.fetch = jest.fn(() => new Promise(() => {}));
		const first = renderAt(PATH);
		expect(first.getByText("Static price list")).toBeTruthy();
		first.unmount();

		prerendered("  \n ");
		failApi();
		const second = renderAt(PATH);
		await waitFor(() => expect(second.getByRole("alert")).toBeTruthy());
	});
});
