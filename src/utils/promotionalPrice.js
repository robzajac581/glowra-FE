/**
 * The "Promotional" price label (GLO-72): when it shows, what it says and how
 * it looks. Shared by PromotionalPriceBadge.jsx (the live page) and
 * scripts/lib/clinic-prerender.js (the prerendered page, GLO-141).
 *
 * CommonJS and plain syntax on purpose, for the same reasons as
 * src/seo/clinicSeo.js: Node requires it from build scripts and webpack/Jest
 * import it from React code.
 */

/**
 * The flag is three-state: true, false, or absent meaning "not assessed".
 * Only a strict `true` is promotional. See PromotionalPriceBadge.jsx.
 * @param {unknown} isPromotional
 * @returns {boolean}
 */
const isPromotionalPrice = (isPromotional) => isPromotional === true;

const PROMOTIONAL_LABEL = "Promotional";

const PROMOTIONAL_TITLE =
	"Promotional price: the clinic listed this as a conditional offer (for example new clients, a limited time, or a package) rather than its standard rate.";

const PROMOTIONAL_BADGE_CLASS =
	"inline-flex items-center rounded-full border border-amber-300 bg-amber-50 " +
	"px-1.5 py-[1px] text-[10px] font-medium leading-tight text-amber-800 " +
	"whitespace-nowrap";

module.exports = {
	isPromotionalPrice,
	PROMOTIONAL_LABEL,
	PROMOTIONAL_TITLE,
	PROMOTIONAL_BADGE_CLASS,
};
