/**
 * Keeps the server-sent page content that React is about to replace (GLO-136).
 *
 * Clinic pages are served with their real content already in #root
 * (scripts/prerender-clinics.js). createRoot() throws that away, so while the
 * API is slow the page is only a spinner, and if the API fails it is only
 * "Failed to load clinic data" with HTTP 200, under the site-wide title.
 * Google calls that a soft 404 and drops the page. Clinic.jsx shows this copy
 * instead in both cases.
 *
 * The HTML comes only from our own build output (escaped by
 * scripts/lib/clinic-prerender.js) and is read once, before React mounts.
 */
let captured = null;

const trimPath = (path) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/**
 * Call once, before createRoot().
 * @param {Document} doc
 * @param {string} pathname
 */
export const captureStaticContent = (doc, pathname) => {
	// Only a prerendered clinic: the 404 page is also served with content in
	// #root, on clinic URLs that don't exist.
	const clinic = doc.querySelector("#root > [data-prerendered-clinic]");
	const description = doc.querySelector('meta[name="description"]');
	captured = clinic
		? {
				path: trimPath(pathname),
				html: clinic.outerHTML,
				title: doc.title,
				description: description ? description.getAttribute("content") : "",
		  }
		: null;
};

/**
 * What the server sent for this path, or null if this page load had none.
 * @param {string} pathname
 * @returns {{ html: string, title: string, description: string } | null}
 */
export const getStaticContent = (pathname) =>
	captured && captured.path === trimPath(pathname) ? captured : null;
