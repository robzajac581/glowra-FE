/**
 * The "complete data" bar for a clinic (GLO-100): at least 3 priced
 * procedures, a photo and a Google rating. Only clinics that meet it go in the
 * sitemap; the clinic page marks the rest noindex until they do.
 *
 * The search-api applies the same bar in SQL for GET /api/clinics/indexable
 * (services/indexableClinics.js). This copy lets the FE re-check that list
 * before writing the sitemap, and lets the client page decide on noindex.
 *
 * CommonJS and plain syntax on purpose, for the same reasons as clinicSeo.js:
 * Node requires it from build scripts and webpack/Jest import it from React
 * code. No spread, for...of or array destructuring.
 *
 * Input: { procedures: [{ price }], rating, photoUrl?, photoCount? }
 *   - procedures: the indexable record's list, or normalizeClinicFromApi's
 *   - a photo is photoCount > 0 (client: rows from /photos) or a photoUrl
 *     (indexable record). Nothing here fetches a photo.
 */

const MIN_PRICED_PROCEDURES = 3;

const isNonEmpty = (value) => typeof value === "string" && value.trim() !== "";

const pricedProcedureCount = (clinic) =>
	(clinic && Array.isArray(clinic.procedures) ? clinic.procedures : []).filter(
		(p) => p && Number(p.price) > 0
	).length;

const hasPhoto = (clinic) =>
	Boolean(clinic) && ((Number(clinic.photoCount) || 0) > 0 || isNonEmpty(clinic.photoUrl));

const hasRating = (clinic) => {
	if (!clinic || clinic.rating === null || clinic.rating === undefined || clinic.rating === "") return false;
	const rating = Number(clinic.rating);
	return Number.isFinite(rating) && rating > 0;
};

/**
 * @param {object} clinic
 * @returns {boolean}
 */
const isCompleteDataClinic = (clinic) =>
	pricedProcedureCount(clinic) >= MIN_PRICED_PROCEDURES && hasPhoto(clinic) && hasRating(clinic);

module.exports = {
	MIN_PRICED_PROCEDURES,
	pricedProcedureCount,
	hasPhoto,
	hasRating,
	isCompleteDataClinic,
};
