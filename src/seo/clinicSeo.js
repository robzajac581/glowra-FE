/**
 * Per-clinic <title>, meta description and JSON-LD (GLO-99).
 *
 * One source for both places a clinic page's head is written:
 *   - scripts/lib/clinic-prerender.js (build-time static HTML, GLO-98)
 *   - src/pages/clinic/Clinic.jsx (client render, via react-helmet-async)
 *
 * CommonJS on purpose: Node requires it from the build script without a
 * transpiler, and webpack/Jest import it from React code.
 *
 * Keep this file free of syntax that CRA's Babel compiles to a runtime-helper
 * import (object/array spread, for...of, array destructuring). Such an import
 * makes webpack treat the file as an ES module, module.exports stops working,
 * and the build fails with "'clinicSeo' is not exported". Use plain property
 * assignment, forEach and reduce instead. `npm run build` catches a regression.
 *
 * Input is a normalized clinic (see normalizeClinicFromApi for the client
 * page, or the GET /api/clinics/indexable record as-is):
 *   { clinicId, clinicName, address, city, state, zipCode, phone,
 *     latitude, longitude, rating, reviewCount, photoUrl,
 *     procedures: [{ procedureName, category, price, priceUnit }] }
 *
 * Deliberate omissions:
 *   - aggregateRating. The rating is Google's, not collected by Glowra, and
 *     Google's review-snippet guidelines say "Don't aggregate reviews or
 *     ratings from other websites." The visible page still shows it.
 *   - image on our photo proxy (/api/photos/proxy). Every crawler hit there
 *     can be a paid Google Places call. Only directly servable URLs are used.
 */

const { clinicPath } = require("./clinicSlug");
const { visibleGoogleRating } = require("./googleRating");

const isNonEmpty = (value) => typeof value === "string" && value.trim() !== "";

const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);

const place = (clinic) => [clinic.city, clinic.state].filter(isNonEmpty).map((s) => s.trim()).join(", ");

const namedProcedures = (clinic) =>
	(Array.isArray(clinic.procedures) ? clinic.procedures : []).filter((p) => p && isNonEmpty(p.procedureName));

const pricedProcedures = (clinic) => namedProcedures(clinic).filter((p) => Number(p.price) > 0);

/**
 * A photo URL that can go into JSON-LD: absolute http(s), not our paid photo
 * proxy, not Google's Places photo endpoint, no API key in it.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
const safeImageUrl = (value) => {
	if (!isNonEmpty(value)) return null;
	let url;
	try {
		url = new URL(value.trim());
	} catch (error) {
		return null;
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") return null;
	if (/\/api\/photos\/proxy\b/i.test(url.pathname)) return null;
	if (/maps\.googleapis\.com$/i.test(url.hostname) && /\/place\/photo/i.test(url.pathname)) return null;
	let hasKey = false;
	url.searchParams.forEach((_, key) => {
		if (/^(key|api_?key)$/i.test(key)) hasKey = true;
	});
	return hasKey ? null : url.href;
};

/**
 * e.g. "Glow Med Spa – Miami, FL | Prices for Botox, Lip Filler | Glowra"
 *
 * @param {object} clinic normalized clinic
 * @returns {string}
 */
const clinicTitle = (clinic) => {
	const name = String(clinic.clinicName || "").trim();
	const where = place(clinic);
	const names = pricedProcedures(clinic)
		.slice(0, 2)
		.map((p) => p.procedureName.trim());
	const head = where ? `${name} – ${where}` : name;
	const prices = names.length ? `Prices for ${names.join(", ")}` : "Prices & Reviews";
	return `${head} | ${prices} | Glowra`;
};

/**
 * @param {object} clinic normalized clinic
 * @returns {string}
 */
const clinicDescription = (clinic) => {
	const name = String(clinic.clinicName || "").trim();
	const where = place(clinic);
	const procedures = namedProcedures(clinic);
	const names = procedures.slice(0, 3).map((p) => p.procedureName.trim());
	// Hidden under the review threshold, as on the page (GLO-147)
	const shown = visibleGoogleRating(clinic.rating, clinic.reviewCount);
	const rating =
		shown !== null ? ` Rated ${shown.toFixed(1)} on Google from ${clinic.reviewCount} reviews.` : "";
	return (
		`Compare prices for ${procedures.length} procedures at ${name}` +
		(where ? ` in ${where}` : "") +
		(names.length ? `, including ${names.join(", ")}.` : ".") +
		rating
	);
};

const usd = (n) =>
	new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
		minimumFractionDigits: 0,
		maximumFractionDigits: 0,
	}).format(n);

/**
 * schema.org MedicalBusiness (a LocalBusiness subtype) for one clinic.
 *
 * @param {object} clinic normalized clinic
 * @param {string} url absolute canonical URL of the clinic page
 * @returns {object}
 */
const clinicSchema = (clinic, url) => {
	const schema = {
		"@context": "https://schema.org",
		"@type": "MedicalBusiness",
		"@id": `${url}#clinic`,
		name: String(clinic.clinicName || "").trim(),
		url,
	};

	if (isNonEmpty(clinic.address) || isNonEmpty(clinic.city)) {
		const address = { "@type": "PostalAddress" };
		if (isNonEmpty(clinic.address)) address.streetAddress = clinic.address.trim();
		if (isNonEmpty(clinic.city)) address.addressLocality = clinic.city.trim();
		if (isNonEmpty(clinic.state)) address.addressRegion = clinic.state.trim();
		if (isNonEmpty(clinic.zipCode)) address.postalCode = clinic.zipCode.trim();
		address.addressCountry = "US";
		schema.address = address;
	}

	if (
		isFiniteNumber(clinic.latitude) &&
		isFiniteNumber(clinic.longitude) &&
		!(clinic.latitude === 0 && clinic.longitude === 0)
	) {
		schema.geo = { "@type": "GeoCoordinates", latitude: clinic.latitude, longitude: clinic.longitude };
	}

	if (isNonEmpty(clinic.phone)) schema.telephone = clinic.phone.trim();

	const image = safeImageUrl(clinic.photoUrl);
	if (image) schema.image = image;

	const priced = pricedProcedures(clinic);
	if (priced.length) {
		const amounts = priced.map((p) => Number(p.price));
		const min = amounts.reduce((a, b) => Math.min(a, b));
		const max = amounts.reduce((a, b) => Math.max(a, b));
		schema.priceRange = min === max ? usd(min) : `${usd(min)}-${usd(max)}`;
		schema.makesOffer = priced.map((p) => {
			const price = Number(p.price);
			const unit = isNonEmpty(p.priceUnit) ? p.priceUnit.trim().replace(/^\//, "") : "";
			const service = { "@type": "Service", name: p.procedureName.trim() };
			if (isNonEmpty(p.category)) service.category = p.category.trim();
			// Glowra prices are estimates shown as "from $X" ("$X+").
			const priceSpecification = { "@type": "UnitPriceSpecification", minPrice: price, priceCurrency: "USD" };
			if (unit) priceSpecification.unitText = unit;
			return {
				"@type": "Offer",
				itemOffered: service,
				price,
				priceCurrency: "USD",
				priceSpecification,
			};
		});
	}

	return schema;
};

/**
 * Everything the head needs, in one object.
 *
 * @param {object} clinic normalized clinic
 * @param {string} siteUrl e.g. https://www.glowra.com (no trailing slash)
 * @returns {{ url: string, title: string, description: string, schema: object }}
 */
const clinicSeo = (clinic, siteUrl) => {
	// Slug URL (GLO-101); the numeric /clinic/:id 301s here.
	const url = `${String(siteUrl).replace(/\/+$/, "")}${clinicPath(clinic.clinicId, clinic.clinicName)}`;
	return {
		url,
		title: clinicTitle(clinic),
		description: clinicDescription(clinic),
		schema: clinicSchema(clinic, url),
	};
};

/**
 * Map the client page's API responses to the normalized clinic shape.
 *
 * @param {object} clinicInfo GET /api/clinics/:id
 * @param {object} groupedProcedures GET /api/clinics/:id/procedures
 *   ({ [category]: { procedures: [{ name, price, priceUnit }] } })
 * @returns {object}
 */
const normalizeClinicFromApi = (clinicInfo, groupedProcedures) => {
	const info = clinicInfo || {};
	const procedures = [];
	const grouped = groupedProcedures || {};
	Object.keys(grouped).forEach((category) => {
		const group = grouped[category];
		const list = group && Array.isArray(group.procedures) ? group.procedures : [];
		list.forEach((p) => {
			if (!p) return;
			const procedure = { procedureName: p.name, category, price: p.price };
			if (isNonEmpty(p.priceUnit)) procedure.priceUnit = p.priceUnit;
			procedures.push(procedure);
		});
	});
	const toNumber = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
	return {
		clinicId: info.clinicId,
		clinicName: info.clinicName,
		address: info.address,
		city: info.city,
		state: info.state,
		zipCode: info.zipCode,
		phone: info.phone,
		latitude: toNumber(info.latitude),
		longitude: toNumber(info.longitude),
		rating: toNumber(info.rating),
		reviewCount: toNumber(info.reviewCount) || 0,
		// GooglePlacesData.Photo; safeImageUrl drops it unless directly servable.
		// The /photos endpoint is never used here: it only returns proxy URLs.
		photoUrl: info.photo,
		procedures,
	};
};

/** JSON for inside a <script> tag: cannot close the tag. */
const safeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

module.exports = {
	safeImageUrl,
	clinicTitle,
	clinicDescription,
	clinicSchema,
	clinicSeo,
	normalizeClinicFromApi,
	safeJson,
};
