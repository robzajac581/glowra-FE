/**
 * When a clinic's Google rating is shown, and how it is labelled (GLO-147).
 *
 * A Google rating is optional: it no longer counts toward a "complete" clinic,
 * and a rating from a handful of reviews says little. So it is shown only when
 * it rests on at least MIN_GOOGLE_REVIEWS reviews, always labelled "Google
 * rating", and a clinic without one shows nothing in its place.
 *
 * Every place that displays, sorts or describes a rating goes through
 * visibleGoogleRating so a hidden rating counts as no rating everywhere.
 *
 * CommonJS and plain syntax on purpose, for the same reasons as clinicSeo.js:
 * Node requires it from build scripts and webpack/Jest import it from React
 * code. No spread, for...of or array destructuring.
 */

const MIN_GOOGLE_REVIEWS = 10;

const GOOGLE_RATING_LABEL = "Google rating";

const toNumber = (value) => {
	if (value === null || value === undefined || value === "") return NaN;
	return Number(value);
};

/**
 * @param {unknown} rating
 * @param {unknown} reviewCount
 * @returns {boolean} true when the rating may be shown
 */
const shouldShowGoogleRating = (rating, reviewCount) => {
	const r = toNumber(rating);
	const n = toNumber(reviewCount);
	return Number.isFinite(r) && r > 0 && Number.isFinite(n) && n >= MIN_GOOGLE_REVIEWS;
};

/**
 * The rating to show, sort or describe by, or null when it is hidden.
 *
 * @param {unknown} rating
 * @param {unknown} reviewCount
 * @returns {number|null}
 */
const visibleGoogleRating = (rating, reviewCount) =>
	shouldShowGoogleRating(rating, reviewCount) ? Number(rating) : null;

module.exports = {
	MIN_GOOGLE_REVIEWS,
	GOOGLE_RATING_LABEL,
	shouldShowGoogleRating,
	visibleGoogleRating,
};
