import { PROCEDURE_LIBRARY, PROCEDURE_GROUP_FALLBACKS } from "../data/procedureLibrary";

const ENTRIES_BY_ID = new Map(PROCEDURE_LIBRARY.map((entry) => [entry.id, entry]));
const cache = new Map();
const NON_SURGICAL = /\bnon ?(surgical|invasive)\b/;

/**
 * Normalize a free-text procedure name for matching: strip accents and ®/™,
 * lowercase, turn punctuation into spaces and collapse whitespace.
 * "Juvéderm® Voluma XC" -> "juvederm voluma xc".
 *
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function normalizeProcedureName(raw) {
	if (raw == null || typeof raw !== "string") return "";
	return raw
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[®™©]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

/**
 * @param {object} winner
 * @param {object} other
 * @returns {boolean} whether `winner` supersedes `other`
 */
function supersedes(winner, other) {
	if (winner === other || !winner.supersedes) return false;
	return winner.supersedes.some(
		(ref) => ref === other.id || (other.group && ref === `group:${other.group}`)
	);
}

/**
 * Resolve a procedure name to its library entry.
 *
 * 1. Collect every entry with a matching pattern and no matching `exclude`
 *    pattern (surgical entries are skipped for "non-surgical" names).
 * 2. Drop a `weak` (generic) entry when a specific match is in its group or
 *    supersedes it; unrelated weak matches stay (and make the name ambiguous).
 * 3. Drop entries superseded by another match.
 * 4. One left -> that entry. Several left, all in one group -> the group's
 *    generic entry. Otherwise -> null, because a combined or ambiguous name
 *    ("Tummy tuck and BBL") should show no explainer rather than a wrong one.
 *
 * @param {string | null | undefined} name
 * @returns {object | null} library entry
 */
export function findProcedureEntry(name) {
	const normalized = normalizeProcedureName(name);
	if (!normalized) return null;
	if (cache.has(normalized)) return cache.get(normalized);

	const nonSurgical = NON_SURGICAL.test(normalized);
	let matches = PROCEDURE_LIBRARY.filter(
		(entry) =>
			entry.match.some((pattern) => pattern.test(normalized)) &&
			!(entry.exclude || []).some((pattern) => pattern.test(normalized)) &&
			!(nonSurgical && entry.surgical)
	);
	// A weak (generic) entry is dropped only when a specific match covers it:
	// same group ("Juvederm filler" -> Juvederm) or it is listed in that
	// match's `supersedes`. An unrelated weak match stays, so combined names
	// like "Botox and Filler" stay ambiguous and get no explainer.
	const specific = matches.filter((entry) => !entry.weak);
	matches = matches.filter(
		(entry) =>
			!entry.weak ||
			!specific.some(
				(other) => (entry.group && other.group === entry.group) || supersedes(other, entry)
			)
	);
	// An entry is dropped only when another match beats it one-way; two
	// entries that supersede each other (cheek filler / jawline filler) both
	// stay and fall through to the group rule below.
	matches = matches.filter(
		(entry) =>
			!matches.some((other) => supersedes(other, entry) && !supersedes(entry, other))
	);

	let result = null;
	if (matches.length === 1) {
		result = matches[0];
	} else if (matches.length > 1) {
		const group = matches[0].group;
		if (group && matches.every((entry) => entry.group === group)) {
			result = ENTRIES_BY_ID.get(PROCEDURE_GROUP_FALLBACKS[group]) || null;
		}
	}
	cache.set(normalized, result);
	return result;
}

/**
 * Plain-language description for a procedure name, or null when the library
 * has no entry for it (callers then render nothing extra).
 *
 * `overrides` is the hook for future clinic-level descriptions: a map keyed
 * by normalized procedure name or library entry id, checked before the
 * shared library.
 *
 * @param {string | null | undefined} name
 * @param {{ overrides?: Record<string, string> }} [options]
 * @returns {{ id: string | null, label: string, description: string } | null}
 */
export function getProcedureDescription(name, { overrides } = {}) {
	const entry = findProcedureEntry(name);
	if (overrides) {
		const normalized = normalizeProcedureName(name);
		const custom = overrides[normalized] ?? (entry ? overrides[entry.id] : undefined);
		if (typeof custom === "string" && custom.trim()) {
			return {
				id: entry ? entry.id : null,
				label: entry ? entry.label : String(name).trim(),
				description: custom.trim(),
			};
		}
	}
	if (!entry) return null;
	return { id: entry.id, label: entry.label, description: entry.description };
}
