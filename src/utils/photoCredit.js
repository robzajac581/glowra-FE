/**
 * Credit for a photo taken from the clinic's own website (GLO-158).
 * Only website photos have an attributionUrl. Google photos may carry
 * attribution text without one, and get no credit from here.
 *
 * @param {{ attribution?: string|null, attributionUrl?: string|null }} photo
 * @returns {{ href: string, text: string }|null} null unless the URL is http(s)
 */
export const photoCredit = (photo) => {
	const { attribution, attributionUrl } = photo || {};
	if (typeof attributionUrl !== "string") return null;

	let url;
	try {
		url = new URL(attributionUrl.trim());
	} catch (error) {
		return null;
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") return null;

	const text = typeof attribution === "string" ? attribution.trim() : "";
	return { href: url.href, text: text || `Photo from ${url.hostname.replace(/^www\./, "")}` };
};
