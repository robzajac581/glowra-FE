// Smoke tests: home -> search -> clinic -> consultation request (GLO-126).
// Every network call is mocked by e2e/mockApi.js; nothing leaves the browser.
const { test, expect } = require("@playwright/test");
const { mockApis } = require("./mockApi");
const { PHOTOS_101 } = require("./fixtures");

let calls;

test.beforeEach(async ({ page }) => {
	calls = await mockApis(page);
});

test.afterEach(() => {
	// A search-API path with no fixture means the app grew a new call: add a
	// fixture for it rather than letting the page silently get a 404.
	expect(calls.unmocked, "search API paths with no e2e fixture").toEqual([]);
});

test("home page loads", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1, name: /discover & book your next cosmetic procedure/i })).toBeVisible();
	await expect(page.getByRole("button", { name: /^search/i })).toBeVisible();
});

test("search from the home page returns clinic results", async ({ page }) => {
	await page.goto("/");
	await page.getByPlaceholder(/procedure, clinic/i).fill("Botox");
	await page.getByRole("button", { name: /^search/i }).click();

	await expect(page).toHaveURL(/\/search\?.*searchQuery=Botox/);
	await expect(page.getByRole("link", { name: /glow med spa/i }).first()).toBeVisible();
	await expect(page.getByRole("link", { name: /sunrise aesthetics/i }).first()).toBeVisible();
});

test("a search result opens the clinic page", async ({ page }) => {
	await page.goto("/search?searchQuery=Botox");
	await page.getByRole("link", { name: /glow med spa/i }).first().click();

	await expect(page).toHaveURL(/\/clinic\/glow-med-spa-101/);
	await expect(page.getByRole("heading", { name: /glow med spa/i }).first()).toBeVisible();
	await expect(page.getByText("Botox").first()).toBeVisible();
});

// GLO-158: a photo from the clinic's own website is credited; others are not.
test("the clinic gallery credits a photo from the clinic's website", async ({ page }) => {
	const [googlePhoto] = PHOTOS_101.photos;
	const sitePhoto = {
		...googlePhoto,
		photoId: 777,
		attribution: "Photo from glow-med-spa.example",
		attributionUrl: "https://glow-med-spa.example/about",
	};
	await page.route("**/api/clinics/101/photos", (route) =>
		route.fulfill({
			headers: { "Access-Control-Allow-Origin": "*" },
			json: { ...PHOTOS_101, count: 2, photos: [sitePhoto, { ...googlePhoto, attribution: "Jane Doe", attributionUrl: null }] },
		})
	);
	// The link must open the site, so answer it here instead of on the network.
	await page.context().route("https://glow-med-spa.example/**", (route) =>
		route.fulfill({ contentType: "text/html", body: "<h1>Clinic site</h1>" })
	);

	await page.goto("/clinic/glow-med-spa-101");
	await expect(page.getByAltText("Glow Med Spa gallery 2")).toBeVisible();
	await expect(page.getByText("Jane Doe")).toHaveCount(0);

	const credit = page.getByRole("link", { name: "Photo from glow-med-spa.example" });
	await expect(credit).toHaveCount(1);
	const [clinicSite] = await Promise.all([page.waitForEvent("popup"), credit.click()]);
	await expect(clinicSite).toHaveURL("https://glow-med-spa.example/about");
});

for (const [size, viewport] of [
	["desktop", { width: 1280, height: 800 }],
	["mobile", { width: 375, height: 812 }],
]) {
	test(`tabbing to an off-screen photo credit slides the gallery to it (${size})`, async ({ page }) => {
		await page.setViewportSize(viewport);
		const [googlePhoto] = PHOTOS_101.photos;
		const photos = [1, 2, 3, 4, 5, 6].map((n) => ({
			...googlePhoto,
			photoId: 700 + n,
			attribution: `Credit ${n}`,
			attributionUrl: n === 1 || n === 5 ? `https://glow-med-spa.example/${n}` : null,
		}));
		await page.route("**/api/clinics/101/photos", (route) =>
			route.fulfill({
				headers: { "Access-Control-Allow-Origin": "*" },
				json: { ...PHOTOS_101, count: photos.length, photos },
			})
		);
		await page.goto("/clinic/glow-med-spa-101");

		const first = page.getByRole("link", { name: "Credit 1" });
		const fifth = page.getByRole("link", { name: "Credit 5" });
		const expectShown = async (credit) => {
			await expect(credit).toBeFocused();
			await expect(credit).toBeInViewport({ ratio: 0.99 });
			// The browser must not scroll the wrapper: that moves the arrows too.
			await expect.poll(() => page.locator(".slider--wrapper").evaluate((el) => el.scrollLeft)).toBe(0);
			await expect(page.getByRole("button", { name: "Next image" })).toBeInViewport({ ratio: 0.99 });
		};

		await first.focus();
		await expect(fifth).not.toBeInViewport();
		await page.keyboard.press("Tab");
		await expectShown(fifth);
		await page.keyboard.press("Shift+Tab");
		await expectShown(first);
	});
}

// GLO-136: the e2e build has no prerendered clinics, so put one in the page
// the way scripts/prerender-clinics.js does, then fail every clinic API call.
test("a prerendered clinic page keeps its content when the API fails", async ({ page }) => {
	const path = "/clinic/glow-med-spa-101";
	await page.route(`**${path}`, async (route) => {
		const response = await route.fetch();
		const html = (await response.text())
			.replace(/<title>[^<]*<\/title>/, "<title>Glow Med Spa static title</title>")
			.replace('<div id="root"></div>', '<div id="root"><main data-prerendered-clinic="101"><h1>Glow Med Spa</h1><p>Static price list</p></main></div>');
		await route.fulfill({ response, body: html });
	});
	await page.route("**/api/clinics/101**", (route) => route.fulfill({ status: 500, body: "{}" }));

	await page.goto(path);
	await expect(page.getByText("Refresh the page to see photos")).toBeVisible();
	await expect(page.getByText("Static price list")).toBeVisible();
	await expect(page).toHaveTitle("Glow Med Spa static title");
	await expect(page.getByText("Failed to load clinic data")).toHaveCount(0);
});

// The bar is fixed to the bottom of the screen, so the page needs room below
// the footer or its last lines can never be scrolled into view.
test("the mobile estimate bar does not cover the end of the footer", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto("/clinic/glow-med-spa-101");

	const credit = page.locator(".footer-data-credit");
	const bar = page.getByTestId("mobile-estimate-bar");
	const gapAboveBar = async () => {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const [creditBox, barBox] = [await credit.boundingBox(), await bar.boundingBox()];
		return barBox.y - (creditBox.y + creditBox.height);
	};

	// The bar grows with each procedure, so check it at its shortest and tallest.
	for (const name of ["Botox", "Lip Filler", "HydraFacial"]) {
		await page.getByRole("row").filter({ hasText: name }).first().getByRole("button", { name: /add/i }).click();
		await expect(bar.getByText(name)).toBeVisible();
		await expect.poll(gapAboveBar).toBeGreaterThanOrEqual(0);
	}

	// Widening to the desktop layout hides the bar and gives the space back.
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(bar).toHaveCount(0);
	expect(await page.evaluate(() => document.body.style.paddingBottom)).toBe("");
});

test("the consultation form posts the expected payload (mocked, never sent)", async ({ page }) => {
	await page.goto("/clinic/glow-med-spa-101");

	// Add a procedure to the estimate.
	const botoxRow = page.getByRole("row").filter({ hasText: "Botox" }).first();
	await botoxRow.getByRole("button", { name: /add/i }).click();

	const form = page.locator("#consultation-request-section").first();
	await expect(form.getByText("Estimate Overview")).toBeVisible();

	await form.getByPlaceholder("Enter your name").fill("Smoke Test");
	await form.getByPlaceholder("Enter your Email").fill("smoke-test@example.com");
	await form.getByRole("button", { name: /request a consultation/i }).click();

	await expect(form.getByText("Request Submitted!")).toBeVisible();
	expect(calls.bookings).toEqual([
		{
			firstName: "Smoke",
			lastName: "Test",
			email: "smoke-test@example.com",
			phone: null,
			message: null,
			patientStatus: "new",
			clinicId: "101",
			clinicName: "Glow Med Spa",
			selectedProcedures: [{ id: 9001, name: "Botox", price: 12 }],
		},
	]);
});
