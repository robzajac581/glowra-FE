/**
 * GLO-131 — shared procedure library: one plain-language description per
 * known procedure type, keyed to the procedure's identity (not to a clinic).
 *
 * Procedure names in the data are free text entered per clinic ("Botox",
 * "Botox 20 units", "BOTOX® Cosmetic", "Botox – forehead"), so an entry is
 * identified by a stable `id` and matched by `match` patterns run against the
 * normalized name (see `normalizeProcedureName` in utils/procedureDescriptions).
 * Lookup rules live there too; the short version:
 *
 *   - `weak` entries (generic ones like "facial" or "dermal filler") lose to
 *     a specific entry in the same group or one that supersedes them; an
 *     unrelated weak match makes the name ambiguous ("Botox and filler").
 *   - `supersedes` lists entry ids (or `group:<name>`) that this entry beats
 *     when both match, e.g. "lip flip" beats "Botox" for "Botox lip flip".
 *   - Entries sharing a `group` that still tie fall back to the group's
 *     generic entry ("Botox / Dysport" -> neurotoxin).
 *   - `exclude` patterns veto an entry ("Dermal implant removal" is not a
 *     breast explant), and `surgical` entries never match names marked
 *     non-surgical or non-invasive ("Non-surgical breast lift").
 *   - Anything still ambiguous (e.g. "Tummy tuck and BBL") gets NO
 *     description. Showing the wrong explainer is worse than showing none.
 *
 * Writing rules for descriptions: what the procedure is, 1–3 short sentences,
 * plain words, no promised outcomes, no medical advice.
 *
 * A clinic-level override can be layered on later without changing this file:
 * `getProcedureDescription(name, { overrides })` checks overrides first.
 */

export const PROCEDURE_GROUP_FALLBACKS = {
	neurotoxin: "neurotoxin",
	filler: "dermal-filler",
};

// Toxin-for-sweating names belong to the hyperhidrosis entry; if that entry
// is vetoed (e.g. "Laser sweat reduction"), show nothing rather than the
// wrinkle text.
// Toxin in the underarms, palms or soles is a sweating treatment
// ("Underarm Botox", "Axillary Botox"), never the face-wrinkle text.
const SWEAT_AREA =
	"(under ?arms?|axill(a|ae|ary)|arm ?pits?|palms?(?! (beach|springs|desert))|palmar|plantar|soles?)";
const TOXIN_WORDS = "(botox|tox|neurotoxin|botulinum|dysport|xeomin|jeuveau|daxxify)";
const SWEAT_NAMES = [/\bsweat/, /\bhyperhidrosis\b/, new RegExp(`\\b${SWEAT_AREA}\\b`)];

export const PROCEDURE_LIBRARY = [
	// ── Neurotoxins ─────────────────────────────────────────────────────────
	{
		id: "neurotoxin",
		label: "Neurotoxin (wrinkle relaxer)",
		group: "neurotoxin",
		weak: true,
		match: [/\bneurotoxins?\b/, /\bwrinkle relax/, /\bbotulinum\b/, /\btox\b/],
		exclude: SWEAT_NAMES,
		description:
			"A neurotoxin, sometimes called a wrinkle relaxer, is an injection such as Botox or Dysport. It relaxes targeted muscles for a few months to soften expression lines.",
	},
	{
		id: "botox",
		label: "Botox",
		group: "neurotoxin",
		match: [/\bbotox\b/],
		exclude: SWEAT_NAMES,
		description:
			"Botox is a prescription injection that relaxes specific facial muscles for a few months. It is most often used to soften lines on the forehead, between the brows and around the eyes.",
	},
	{
		id: "dysport",
		label: "Dysport",
		group: "neurotoxin",
		match: [/\bdysport\b/],
		exclude: SWEAT_NAMES,
		description:
			"Dysport is a brand of botulinum toxin injection, similar to Botox. It relaxes targeted muscles for a few months to soften expression lines, such as frown lines.",
	},
	{
		id: "xeomin",
		label: "Xeomin",
		group: "neurotoxin",
		match: [/\bxeomin\b/],
		exclude: SWEAT_NAMES,
		description:
			"Xeomin is a brand of botulinum toxin injection, similar to Botox. It relaxes targeted muscles for a few months to soften expression lines.",
	},
	{
		id: "jeuveau",
		label: "Jeuveau",
		group: "neurotoxin",
		match: [/\bjeuveau\b/],
		exclude: SWEAT_NAMES,
		description:
			"Jeuveau is a brand of botulinum toxin injection, similar to Botox, made for frown lines between the brows. Its effect lasts a few months.",
	},
	{
		id: "daxxify",
		label: "Daxxify",
		group: "neurotoxin",
		match: [/\bdaxxify\b/],
		exclude: SWEAT_NAMES,
		description:
			"Daxxify is a brand of botulinum toxin injection, similar to Botox, used for frown lines. It is designed to last longer than some other brands.",
	},
	{
		id: "letybo",
		label: "Letybo",
		group: "neurotoxin",
		match: [/\bletybo\b/],
		exclude: SWEAT_NAMES,
		description:
			"Letybo is a newer brand of botulinum toxin injection, similar to Botox, used for frown lines between the brows.",
	},
	{
		id: "lip-flip",
		label: "Lip flip",
		supersedes: ["group:neurotoxin"],
		match: [/\blip flip\b/],
		description:
			"A lip flip uses a few small neurotoxin injections, such as Botox, just above the upper lip. Relaxing that muscle lets the lip turn slightly outward.",
	},
	{
		id: "hyperhidrosis",
		label: "Botox for sweating (hyperhidrosis)",
		supersedes: ["group:neurotoxin"],
		// Bare "sweat" names are often miraDry or laser treatments, so a sweat
		// name only matches with a toxin word ("Botox for sweating").
		match: [
			/\bhyperhidrosis\b/,
			/\b(botox|tox|neurotoxin|botulinum|dysport|xeomin|jeuveau|daxxify)\b.*\bsweat/,
			/\bsweat.*\b(botox|tox|neurotoxin|botulinum|dysport|xeomin|jeuveau|daxxify)\b/,
			new RegExp(`\\b${TOXIN_WORDS}\\b.*\\b${SWEAT_AREA}\\b`),
			new RegExp(`\\b${SWEAT_AREA}\\b.*\\b${TOXIN_WORDS}\\b`),
		],
		// miraDry, lasers and sweat-gland removal are other treatments. "Gland"
		// and "removal" only veto when no toxin word is present, so "Botox
		// Sweat Gland" still matches.
		exclude: [
			/\bmira ?dry\b/,
			/\blaser\b/,
			/\bmicrowave\b/,
			/\biontophoresis\b/,
			/^(?!.*\b(botox|tox|neurotoxin|botulinum|dysport|xeomin|jeuveau|daxxify)\b).*\b(glands?|removal)\b/,
		],
		description:
			"Neurotoxin injections, such as Botox, placed in areas like the underarms or palms to reduce heavy sweating. The effect wears off over time.",
	},

	// ── Fillers and other injectables ───────────────────────────────────────
	{
		id: "dermal-filler",
		label: "Dermal filler",
		group: "filler",
		weak: true,
		supersedes: ["facial"],
		match: [/\bfillers?\b/, /\bhyaluronic\b/],
		// "Hyaluronic Acid Serum" is skincare, not an injection.
		exclude: [/\b(serums?|creams?|moisturi[sz]ers?|masks?|skincare)\b/],
		description:
			"Dermal filler is a gel, usually made of hyaluronic acid, injected under the skin. It adds volume or smooths lines in areas like the lips, cheeks or under the eyes.",
	},
	{
		id: "juvederm",
		label: "Juvederm",
		group: "filler",
		match: [/\bjuvederm\b/, /\bvoluma\b/, /\bvolbella\b/, /\bvoll?ure\b/, /\bvolux\b/],
		description:
			"Juvederm is a family of hyaluronic acid fillers. Different products in the range are made for areas such as the lips, cheeks, chin and fine lines.",
	},
	{
		id: "skinvive",
		label: "SkinVive",
		supersedes: ["juvederm"],
		match: [/\bskinvive\b/],
		description:
			"SkinVive is a hyaluronic acid injection placed in tiny amounts across the cheeks to improve skin smoothness and hydration, rather than to add volume.",
	},
	{
		id: "restylane",
		label: "Restylane",
		group: "filler",
		match: [/\brestylane\b/, /\bkysse\b/, /\bdefyne\b/, /\brefyne\b/, /\beyelight\b/],
		description:
			"Restylane is a family of hyaluronic acid fillers. Different products in the range are made for lips, cheeks, smile lines and under the eyes.",
	},
	{
		id: "rha",
		label: "RHA filler",
		group: "filler",
		match: [/\brha\b/],
		description:
			"RHA is a line of hyaluronic acid fillers designed for areas of the face that move a lot, such as smile lines.",
	},
	{
		id: "revanesse-versa",
		label: "Revanesse Versa",
		group: "filler",
		match: [/\brevanesse\b/, /\bversa\b/],
		description:
			"Revanesse Versa is a hyaluronic acid filler used to smooth lines, such as smile lines, and to add volume to the lips.",
	},
	{
		id: "belotero",
		label: "Belotero",
		group: "filler",
		match: [/\bbelotero\b/],
		description:
			"Belotero is a soft hyaluronic acid filler often used for fine lines and delicate areas, such as under the eyes.",
	},
	{
		id: "radiesse",
		label: "Radiesse",
		group: "filler",
		match: [/\bradiesse\b/],
		description:
			"Radiesse is an injectable filler made of tiny calcium-based particles in a gel. It adds volume and helps the skin build collagen, and is often used on the cheeks, jawline and hands.",
	},
	{
		id: "sculptra",
		label: "Sculptra",
		group: "filler",
		match: [/\bsculptra\b/],
		description:
			"Sculptra is an injectable that helps the skin build collagen gradually over a series of sessions. It is used to restore volume in areas like the cheeks and temples.",
	},
	{
		id: "bellafill",
		label: "Bellafill",
		group: "filler",
		match: [/\bbellafill\b/],
		description:
			"Bellafill is a long-lasting filler made of collagen with tiny supportive beads. It is used for smile lines and some types of acne scars.",
	},
	{
		id: "renuva",
		label: "Renuva",
		group: "filler",
		match: [/\brenuva\b/],
		description:
			"Renuva is an injectable made from processed donor fat tissue. It encourages your body to gradually replace lost volume with its own fat.",
	},
	{
		id: "lip-filler",
		label: "Lip filler",
		group: "filler",
		supersedes: ["group:filler"],
		match: [/\blips? (filler|injection|augmentation|enhancement)/, /\bfillers? .*\blips?\b/, /\blip .*\bfillers?\b/],
		// "Lip Augmentation Surgery", lip implants and fat transfer are not filler.
		exclude: [/\bsurg(ery|ical)\b/, /\bimplants?\b/, /\bpermanent\b/, /\bfat\b/],
		description:
			"Lip filler is a hyaluronic acid gel injected into the lips to add volume, define their shape or smooth fine lines around the mouth.",
	},
	{
		id: "cheek-filler",
		label: "Cheek filler",
		group: "filler",
		supersedes: ["group:filler"],
		match: [/\bcheeks? .*\bfillers?\b/, /\bfillers? .*\bcheeks?\b/],
		description:
			"Cheek filler places hyaluronic acid or a similar filler over the cheekbones to add volume and lift to the mid-face.",
	},
	{
		id: "jawline-filler",
		label: "Jawline filler",
		group: "filler",
		supersedes: ["group:filler"],
		match: [/\bjaw(line)? .*\bfillers?\b/, /\bfillers? .*\bjaw(line)?\b/],
		description:
			"Jawline filler is a firm filler injected along the jaw to give it a more defined edge.",
	},
	{
		id: "chin-filler",
		label: "Chin filler",
		group: "filler",
		supersedes: ["group:filler"],
		match: [/\bchin .*\bfillers?\b/, /\bfillers? .*\bchin\b/],
		description:
			"Chin filler is injected into the chin to add projection or improve its shape, without surgery.",
	},
	{
		id: "under-eye-filler",
		label: "Under-eye filler",
		group: "filler",
		supersedes: ["group:filler"],
		match: [/\btear trough\b/, /\bunder ?eye\b.*\bfillers?\b/, /\bfillers?\b.*\bunder ?eye\b/],
		exclude: [/\bpr[pf]\b/, /\bbags?\b/, /\bremoval\b/, /\bsurgery\b/, /\bbleph/],
		description:
			"Under-eye filler places a small amount of hyaluronic acid filler in the hollow under the eye, called the tear trough, to soften shadows.",
	},
	{
		id: "non-surgical-rhinoplasty",
		label: "Non-surgical rhinoplasty",
		supersedes: ["group:filler", "rhinoplasty"],
		match: [/\b(non ?surgical|liquid) (rhinoplasty|nose job)\b/, /\bnose job\b.*\bfiller\b/],
		description:
			"A non-surgical rhinoplasty uses filler injections to adjust the shape of the nose, for example to smooth a bump. It does not make the nose smaller.",
	},
	{
		id: "hylenex",
		label: "Filler dissolving (Hylenex)",
		supersedes: ["group:filler"],
		match: [/\bhylenex\b/, /\bfillers? (dissolv|reversal|removal)/, /\bdissolving fillers?\b/],
		description:
			"Hylenex is an enzyme injection that dissolves hyaluronic acid filler, for example to adjust or remove filler placed before.",
	},
	{
		id: "kybella",
		label: "Kybella",
		match: [/\bkybella\b/],
		description:
			"Kybella is an injection that breaks down fat cells under the chin. It usually takes more than one session.",
	},
	{
		id: "prp",
		label: "PRP (platelet-rich plasma)",
		weak: true,
		match: [/\bprp\b/, /\bplatelet rich plasma\b/, /\bprf\b/],
		description:
			"PRP (platelet-rich plasma) uses a small sample of your own blood, spun to concentrate the platelets. The concentrate is then applied to the skin or scalp.",
	},
	{
		id: "prp-hair",
		label: "PRP for hair loss",
		supersedes: ["prp", "hair-transplant"],
		match: [/\b(prp|prf|platelet)\b.*\bhair\b/, /\bhair\b.*\b(prp|prf|platelet)\b/],
		description:
			"PRP for hair loss injects a concentrate made from your own blood platelets into the scalp, usually over a series of sessions.",
	},
	{
		id: "mesotherapy",
		label: "Mesotherapy",
		match: [/\bmesotherapy\b/, /\blipo ?dissolve\b/],
		description:
			"Mesotherapy is a series of small injections of vitamins, enzymes or other ingredients into the middle layer of the skin.",
	},
	{
		id: "vitamin-injection",
		label: "Vitamin injection",
		match: [
			/\bb ?12\b/,
			/\bvitamin\b.*\b(injection|shot)\b/,
			/\blipo ?(b|c|mino)\b/,
			/\blipo\b.*\b(injections?|shots?)\b/,
		],
		description:
			"A quick injection of vitamin B12 or a blend of vitamins, usually into the arm muscle.",
	},
	{
		id: "iv-therapy",
		label: "IV therapy",
		match: [
			/^iv\b/,
			/\biv$/,
			/\biv (therapy|hydration|drips?|infusions?|vitamins?|nutritional|wellness)\b/,
			/\bmyers?( s)? cocktail\b/,
			/\bdrips?$/,
		],
		// "IV sedation" is anesthesia, and ketamine or antibiotic infusions are
		// medical treatments, not vitamin drips.
		exclude: [
			/\b(stage|grade|type|class|phase|level) iv\b/,
			/\bsedation\b/,
			/\ban(a)?esthe/,
			/\bketamine\b/,
			/\bantibiotics?\b/,
			// "Fitzpatrick IV" is a skin type, not an IV drip.
			/\bfitzpatrick\b/,
			/\bskin type\b/,
		],
		description:
			"IV therapy delivers fluids, vitamins and minerals directly into a vein through a small drip, usually over 30 to 60 minutes.",
	},
	{
		id: "medical-weight-loss",
		label: "Medical weight loss",
		match: [
			/\bmedical weight loss\b/,
			/\bweight loss (program|management)/,
			/\bprescription weight loss\b/,
			/\bsemaglutide\b/,
			/\btirzepatide\b/,
			/\bglp ?1\b/,
		],
		description:
			"Medical weight loss is a supervised program that may include prescription medication, such as semaglutide or tirzepatide, regular check-ins and nutrition guidance.",
	},
	{
		id: "kenalog",
		label: "Cortisone injection",
		match: [/\bkenalog\b/, /\bcortisone\b/, /\bsteroid injection\b/],
		description:
			"A small injection of a diluted steroid into an inflamed acne cyst or a raised scar to help it settle down faster.",
	},

	// ── Skin treatments ─────────────────────────────────────────────────────
	{
		id: "facial",
		label: "Facial",
		weak: true,
		match: [/\bfacials?( package of \d+| single treatment| treatment)?$/],
		exclude: [/\bmicroinjector\b/, /\bsalmon\b/, /\bradio ?frequency\b/, /\bvampire\b/],
		description:
			"A facial is a skin treatment that typically includes cleansing, exfoliation, extractions and a mask, tailored to your skin type.",
	},
	{
		id: "hydrafacial",
		label: "HydraFacial",
		supersedes: ["facial"],
		match: [/\bhydra ?facial\b/],
		description:
			"A HydraFacial uses a machine to cleanse, exfoliate and gently suction out pores, then apply hydrating serums. There is usually no downtime.",
	},
	{
		id: "diamondglow",
		label: "DiamondGlow",
		match: [/\bdiamond ?glow\b/],
		description:
			"DiamondGlow is a facial that exfoliates with a diamond-tipped wand, suctions out pores and infuses a serum in one step.",
	},
	{
		id: "dermaplaning",
		label: "Dermaplaning",
		supersedes: ["facial"],
		match: [/\bdermaplan/],
		description:
			"Dermaplaning uses a small blade to gently scrape off dead skin cells and fine facial hair, leaving the skin smoother.",
	},
	{
		id: "microdermabrasion",
		label: "Microdermabrasion",
		match: [/\bmicroderm/],
		description:
			"Microdermabrasion exfoliates the outer layer of skin using a device with fine crystals or a diamond tip and gentle suction.",
	},
	{
		id: "chemical-peel",
		label: "Chemical peel",
		supersedes: ["facial"],
		match: [/\bpeels?\b/, /\bpell\b/, /\bglycolic\b/, /\bjessner\b/, /\btca\b/, /\bphenol\b/],
		// "Hollywood Carbon Peel" is a laser treatment, not an acid peel.
		exclude: [/\bpeel off\b/, /\bcarbon\b/, /\bhollywood\b/],
		description:
			"A chemical peel applies an acid solution to remove the outer layers of skin. Light peels have little downtime; deeper peels take longer to heal.",
	},
	{
		id: "microneedling",
		label: "Microneedling",
		supersedes: ["prp", "scar-revision"],
		match: [/\bmicro ?needling\b/, /\bskin ?pen\b/, /\bcollagen induction\b/],
		description:
			"Microneedling uses a device with very fine needles to make tiny punctures in the skin. This prompts the skin's natural healing and collagen production.",
	},
	{
		id: "rf-microneedling",
		label: "RF microneedling (e.g. Morpheus8)",
		supersedes: ["microneedling", "prp", "skin-tightening"],
		match: [/\bmorpheus ?8?\b/, /\bvivace\b/, /\brf microneedling\b/, /\bradio ?frequency microneedling\b/, /\bpotenza\b/],
		description:
			"RF microneedling combines microneedling with radiofrequency energy, which heats deeper layers of skin to encourage collagen and tightening.",
	},
	{
		id: "laser-hair-removal",
		label: "Laser hair removal",
		match: [/\blaser hair\b/, /\bhair (removal|reduction)\b/],
		// Electrolysis, waxing, sugaring and threading remove hair without a
		// laser; "laser hair growth" is a hair-loss treatment.
		exclude: [
			/\belectrolysis\b/,
			/\bwax(ing)?\b/,
			/\bsugaring\b/,
			/\bthreading\b/,
			/\bshav(e|ing)\b/,
			/\b(re)?growth\b/,
			/\bhair (loss|restoration)\b/,
			// hair removal creams are depilatories, not lasers
			/\b(creams?|depilator\w*|epilator)\b/,
		],
		description:
			"Laser hair removal uses pulses of light to damage hair follicles and reduce hair growth. It takes several sessions spaced weeks apart.",
	},
	{
		id: "ipl",
		label: "IPL / BroadBand Light (BBL) photofacial",
		supersedes: ["brazilian-butt-lift", "facial"],
		match: [
			/\bipl\b/,
			/\bphoto ?facial\b/,
			/\bintense pulsed light\b/,
			/\bbroad ?band light\b/,
			/\bbbl\b.*\b(photo|forever|hero|face|therapy|laser|pulsed|light|series)/,
			/\b(forever \w+|hero|laser|photo)\b.*\bbbl\b/,
			// BroadBand Light by skin area ("BBL Neck", "Face BBL").
			/\bbbl\b.*\b(neck|chest|decollete|hands?)\b/,
			/\b(face|facial|neck|chest|decollete|hands?)\b.*\bbbl\b/,
			/\bphotorejuvenation\b/,
		],
		exclude: [/\bbrazilian\b/, /\bbutt(ock)?s?\b/, /\bfat\b/, /\blipo/],
		description:
			"IPL (intense pulsed light), also called a photofacial or BroadBand Light (BBL), uses bright light to target sun spots, redness and uneven skin tone.",
	},
	{
		id: "moxi",
		label: "Moxi laser",
		match: [/\bmoxi\b/],
		description:
			"Moxi is a gentle laser that treats the surface of the skin to improve tone, texture and sun damage, with little downtime.",
	},
	{
		id: "laser-resurfacing",
		label: "Laser skin resurfacing",
		supersedes: ["chemical-peel", "facial", "scar-revision"],
		match: [
			/\bresurfacing\b/,
			/\bco2\b/,
			/\bfraxel\b/,
			/\bhalo\b/,
			/\berbium\b/,
			/\bfractional\b/,
			/\bcool ?peel\b/,
			/\b(micro|nano)?laser ?peel\b/,
			/\bsciton\b/,
			/\blaser skin\b/,
			/\blaser facial\b/,
			/\bfull face laser\b/,
		],
		// "Laser Skin Tightening" is a heat-based tightening treatment.
		exclude: [/\btightening\b/],
		description:
			"Laser skin resurfacing uses a laser to remove or heat thin layers of skin, prompting new skin to grow. It is used for wrinkles, scars and sun damage; recovery depends on how deep it goes.",
	},
	{
		id: "tattoo-removal",
		label: "Laser tattoo removal",
		match: [/\btattoo removal\b/],
		description:
			"Laser tattoo removal breaks tattoo ink into tiny particles that the body clears over time. Most tattoos need several sessions.",
	},
	{
		id: "ultrasound-tightening",
		label: "Ultrasound skin tightening (e.g. Ultherapy)",
		supersedes: ["skin-tightening"],
		match: [/\bulthera(py)?\b/, /\bsofwave\b/],
		description:
			"Ultherapy and Sofwave use ultrasound energy to heat deeper layers of skin and encourage collagen, for gradual tightening on the face, neck or chest.",
	},
	{
		id: "skin-tightening",
		label: "Skin tightening",
		weak: true,
		match: [/\bskin tightening\b/, /\bthermage\b/, /\btempsure\b/, /\bexilis\b/],
		description:
			"Skin tightening treatments use heat energy, such as radiofrequency or ultrasound, to encourage collagen and firm loose skin. Results build gradually.",
	},
	{
		id: "rf-assisted-lipo",
		surgical: true,
		label: "BodyTite / FaceTite",
		supersedes: ["liposuction", "skin-tightening"],
		match: [/\bbodytite\b/, /\bfacetite\b/, /\baccutite\b/],
		description:
			"BodyTite and FaceTite use a thin probe placed under the skin to deliver radiofrequency energy, melting small amounts of fat and tightening skin. It is a minimally invasive procedure.",
	},
	{
		id: "renuvion",
		label: "Renuvion (J-Plasma)",
		supersedes: ["skin-tightening"],
		match: [/\brenuvion\b/, /\bj ?plasma\b/],
		description:
			"Renuvion, also known as J-Plasma, uses helium plasma and radiofrequency energy to tighten loose skin. It is often done alongside liposuction or other surgery.",
	},
	{
		id: "coolsculpting",
		label: "CoolSculpting",
		match: [/\bcool ?sculpt/, /\bcryolipolysis\b/],
		description:
			"CoolSculpting is a non-surgical treatment that cools targeted areas to break down fat cells, which the body then clears over the following weeks.",
	},
	{
		id: "emsculpt",
		label: "Emsculpt / CoolTone (muscle toning)",
		match: [/\bemsculpt\b/, /\bcool ?tone\b/],
		description:
			"Emsculpt and CoolTone use magnetic energy to cause strong muscle contractions, to build and tone muscle in areas such as the abdomen and buttocks.",
	},
	{
		id: "sclerotherapy",
		label: "Sclerotherapy",
		match: [/\bsclerotherapy\b/, /\bsclero\b/, /\bspider veins?\b/],
		// Laser vein treatment is not an injection.
		exclude: [/\blaser\b/, /\byag\b/, /\bsun damage\b/],
		description:
			"Sclerotherapy is an injection of a solution into small spider or varicose veins that makes them close and fade over time.",
	},
	{
		id: "led-therapy",
		label: "LED light therapy",
		supersedes: ["facial"],
		match: [/\bled (light|therapy|facial|mask)\b/, /\b(red|blue) light\b/, /\bcelluma\b/],
		description:
			"LED light therapy shines specific colors of light, such as red or blue, on the skin as a gentle, painless treatment.",
	},
	{
		id: "skin-lesion-removal",
		surgical: true,
		label: "Mole, skin tag or cyst removal",
		// Needs removal wording: "Mole Check", "Acne Cyst Injection" and
		// "Pigmented Lesion Treatment" are not surgical removals.
		match: [
			/\b(moles?|skin tags?|cysts?|lesions?)\b.*\b(removal|remove|excision|excise)\b/,
			/\b(removal|excision) of .*\b(moles?|skin tags?|cysts?|lesions?)\b/,
		],
		exclude: [
			/\bvascular\b/,
			/\bkeratosis\b/,
			/\binjections?\b/,
			/\blaser\b/,
			/\bchecks?\b/,
			/\bscreening\b/,
			/\bpigment(ed)?\b/,
		],
		description:
			"Removal of a small growth on the skin, such as a mole, skin tag or cyst, usually done in the office with local numbing.",
	},
	{
		id: "thread-lift",
		label: "Thread lift",
		match: [
			/\bthread ?lifts?\b/,
			/\bpdo\b/,
			/\binstalift\b/,
			/\b(lifting|smooth|glow|collagen|barber|mono|cog) ?threads?\b/,
		],
		exclude: [/\bveins?\b/],
		description:
			"A thread lift places dissolvable threads under the skin to gently lift sagging areas, such as the cheeks or jawline, without surgery.",
	},
	{
		id: "permanent-makeup",
		label: "Permanent makeup",
		match: [/\bpermanent (eyeliner|makeup)\b/, /\bmicroblading\b/, /\blip blush\b/],
		description:
			"Permanent makeup is cosmetic tattooing that adds long-lasting color to the brows, eyelids or lips.",
	},
	{
		id: "scar-revision",
		label: "Scar revision",
		weak: true,
		match: [/\bscars?\b/],
		description:
			"Scar revision uses surgery, lasers or other treatments to make a scar less noticeable.",
	},

	// ── Breast and chest ────────────────────────────────────────────────────
	{
		id: "breast-augmentation",
		surgical: true,
		label: "Breast augmentation",
		match: [
			/\bbreast aug/,
			/\bbreast enlargement\b/,
			/\b(saline|silicone) breast\b/,
			/\baugmentation mamm[ao]plasty\b/,
			/\bmamm[ao]plasty\b.*\baugmentation\b/,
		],
		description:
			"Breast augmentation is surgery that increases breast size or restores volume, usually with saline or silicone implants.",
	},
	{
		id: "fat-transfer-breast",
		surgical: true,
		label: "Fat transfer to the breasts",
		supersedes: ["breast-augmentation", "fat-transfer"],
		match: [/\bfat (transfer|graft(ing)?)\b.*\bbreasts?\b/, /\bbreast\b.*\bfat (transfer|graft)/, /\bnatural breast aug/],
		description:
			"Fat transfer to the breasts uses liposuction to take fat from another area, then injects it into the breasts to add modest volume, instead of using implants.",
	},
	{
		id: "breast-lift",
		surgical: true,
		label: "Breast lift (mastopexy)",
		match: [/\bbreast lift\b/, /\bmastopexy\b/],
		description:
			"A breast lift (mastopexy) removes extra skin and reshapes breast tissue to raise breasts that sag. On its own it does not add much size.",
	},
	{
		id: "breast-augmentation-lift",
		surgical: true,
		label: "Breast lift with augmentation",
		supersedes: ["breast-augmentation", "breast-lift"],
		match: [
			/^(?=.*\b(breast|mastopexy)\b)(?=.*\b(aug|augmentation|implants?)\b)(?=.*\b(lift|mastopexy)\b)(?!.*\b(no|without) implants?\b)(?!.*\b(revision|removal|explant|replace|replacement)\b)/,
		],
		description:
			"A breast lift combined with breast augmentation: implants add volume while the lift removes extra skin and raises the breasts.",
	},
	{
		id: "breast-reduction",
		surgical: true,
		label: "Breast reduction",
		match: [/\bbreast reduction\b/, /\breduction mamm[ao]plasty\b/, /\bmamm[ao]plasty\b.*\breduction\b/],
		description:
			"Breast reduction surgery removes breast tissue, fat and skin to make the breasts smaller and lighter, and reshapes them.",
	},
	{
		id: "gynecomastia",
		surgical: true,
		label: "Male breast reduction (gynecomastia)",
		supersedes: ["breast-reduction", "liposuction", "nipple-areola"],
		match: [/\bgynecomastia\b/, /\bmale breast\b/, /\bbreast reduction for men\b/, /\bliposuction chest male\b/, /\bsub areolar\b/],
		description:
			"Gynecomastia surgery reduces enlarged breast tissue in men, using liposuction, surgical removal of tissue, or both.",
	},
	{
		id: "breast-implant-removal",
		surgical: true,
		label: "Breast implant removal (explant)",
		match: [
			/\bexplant/,
			/\bimplants? removal\b/,
			/\bremoval of (breast )?implants\b/,
			/\ben bloc\b/,
			/\bcapsulectomy\b/,
		],
		// Implants elsewhere in the body (glute, lip, dental...) are not breast
		// explants.
		exclude: [
			/\bdermal\b/,
			/\b(contraceptive|nexplanon|birth control|hormone|pellets?)\b/,
			/\b(glute\w*|butt(ock)?s?|lips?|chin|cheeks?|calf|calves|pec(toral)?s?|dental|tooth|teeth|jaw|testicular|penile|hip|facial|nose|nasal)\b/,
		],
		description:
			"Breast implant removal (explant) takes out breast implants, sometimes along with the scar tissue capsule around them, called a capsulectomy.",
	},
	{
		id: "breast-revision",
		surgical: true,
		label: "Breast implant revision",
		supersedes: ["breast-augmentation", "breast-implant-removal"],
		match: [
			/\b(implant|augmentation|aug) revision\b/,
			/\brevision (breast )?aug/,
			/\bbreast implant revision\b/,
			/^breast revision$/,
			/\bimplant exchange\b/,
			/\bremove (and )?replace\b/,
			/\bremoval (and )?replacement\b/,
			/\bimplant (lowering|raising)\b/,
			/\bcapsul+or+a?h?phy\b/,
			/\bre ?augmentation\b/,
			/\bchange to under muscle\b/,
		],
		description:
			"Breast revision surgery replaces or adjusts existing breast implants, for example to change their size, fix their position or treat scar tissue.",
	},
	{
		id: "nipple-areola",
		surgical: true,
		label: "Nipple or areola surgery",
		match: [
			/\b(inverted|inversion) nipples?\b/,
			/\bnipple (inversion|reduction|correction|repair)\b/,
			/\binverted nipple\b/,
			/\bareolas? reduction\b/,
		],
		description:
			"Surgery to reduce the size of the nipples or areolas, or to correct inverted nipples.",
	},
	{
		id: "axillary-breast",
		surgical: true,
		label: "Underarm breast tissue removal",
		supersedes: ["liposuction"],
		match: [/\baxillary (breast|roll)\b/],
		description:
			"Removal of extra breast tissue or fat in the armpit area, by surgical excision or liposuction.",
	},
	{
		id: "pectoral-implants",
		surgical: true,
		label: "Pectoral implants",
		match: [/\bpec(toral)? (implants?|augmentation)\b/],
		description:
			"Pectoral implants are soft silicone implants placed under the chest muscle to make the chest look fuller and more defined.",
	},

	// ── Body ────────────────────────────────────────────────────────────────
	{
		id: "tummy-tuck",
		surgical: true,
		label: "Tummy tuck (abdominoplasty)",
		supersedes: ["liposuction"],
		match: [/\btummy ?tucks?\b/, /\babdominoplasty\b/],
		description:
			"A tummy tuck (abdominoplasty) removes extra skin and fat from the abdomen and usually tightens the underlying muscles. A mini tummy tuck treats only the area below the belly button.",
	},
	{
		id: "panniculectomy",
		surgical: true,
		label: "Panniculectomy",
		match: [/\bpanniculectomy\b/],
		description:
			"A panniculectomy removes the overhanging apron of skin and fat from the lower abdomen, often after major weight loss. Unlike a tummy tuck, it does not tighten the muscles.",
	},
	{
		id: "mommy-makeover",
		surgical: true,
		label: "Mommy makeover",
		supersedes: [
			"breast-augmentation",
			"breast-lift",
			"breast-augmentation-lift",
			"breast-reduction",
			"tummy-tuck",
			"liposuction",
			"brazilian-butt-lift",
		],
		match: [/\bmomm?y makeover\b/, /\bmummy makeover\b/],
		description:
			"A mommy makeover combines several procedures, often a tummy tuck with breast surgery and liposuction, to address changes after pregnancy. The exact combination varies by patient.",
	},
	{
		id: "liposuction",
		surgical: true,
		label: "Liposuction",
		match: [/\blipo(suction|plasty|sculpt\w*)?\b/, /\blipo ?360\b/, /\bsmart ?lipo\b/, /\bvaser\b/],
		// "Lipo C injection", "Lipo-Mino shot" and "Lipo Dissolve" are injections,
		// not liposuction.
		exclude: [
			/\blipo ?(b|c|mino|dissolve)\b/,
			/\b(injections?|shots?|dissolve|dissolving)\b/,
			/\b(does not|not) include\b/,
			/\btop surgery\b/,
			/\bdeflation\b/,
			// Non-surgical "lipo" treatments and aftercare are not liposuction:
			// "Lipo Cavitation", "Laser Lipo" / "Lipo Laser" (often a no-incision
			// device), "Post-Lipo Lymphatic Massage", "Lipo Garment", "Lipo Foam".
			/\bcavitation\b/,
			/\blaser lipo\b/,
			/\blipo laser\b/,
			/\blipolysis\b/,
			/\bradio ?frequency\b/,
			/\bpost (op )?lipo\b/,
			/\bpost ?op(erative)?\b/,
			/\b(massages?|lymphatic|drainage|garments?|compression|foams?|boards?|aftercare|after care)\b/,
		],
		description:
			"Liposuction removes fat from specific areas, such as the abdomen, flanks or thighs, through small incisions using a thin tube.",
	},
	{
		id: "lipedema",
		surgical: true,
		label: "Lipedema surgery",
		supersedes: ["liposuction"],
		match: [/\blipedema\b/],
		description:
			"Lipedema surgery uses specialized liposuction to remove the abnormal fat buildup of lipedema, usually in the legs or arms.",
	},
	{
		id: "buffalo-hump",
		surgical: true,
		label: "Buffalo hump removal",
		supersedes: ["liposuction"],
		match: [/\bbuffalo hump\b/],
		description:
			"Removal of a fatty hump at the back of the neck, usually with liposuction.",
	},
	{
		id: "brazilian-butt-lift",
		surgical: true,
		label: "Brazilian butt lift (BBL)",
		supersedes: ["liposuction", "fat-transfer"],
		match: [
			/\bbrazilian butt ?lift\b/,
			/\bbrazilian buttock lift\b/,
			/\bbbl\b/,
			/\bfat (transfer|graft(ing)?) to (the )?butt(ocks?)?\b/,
			/\bbuttock enhancement with fat/,
			/\bbrazilian butt\b/,
		],
		// "BBL" with a face/neck/chest/hands area is BroadBand Light, not the
		// butt lift; if the light entry is vetoed too, show nothing. A lipo or
		// fat word keeps it surgical ("BBL with neck lipo").
		exclude: [
			/\bliquid bbl\b/,
			/^(?!.*\b(lipo\w*|fat)\b).*\b(face|facial|neck|chest|decollete|hands?)\b/,
		],
		description:
			"A Brazilian butt lift (BBL) uses liposuction to remove fat from areas like the abdomen or flanks, then injects some of it into the buttocks to add volume and shape.",
	},
	{
		id: "buttock-lift",
		surgical: true,
		label: "Buttock lift",
		match: [/\bbuttocks? lift\b/, /\bgluteoplasty\b/],
		description:
			"A buttock lift removes extra skin, and sometimes fat, to lift and tighten sagging buttocks, often after weight loss.",
	},
	{
		id: "buttock-implants",
		surgical: true,
		label: "Buttock implants",
		match: [/\bbutt(ock)? implants?\b/, /\bgluteal implants?\b/],
		description:
			"Buttock augmentation with implants places soft silicone implants in the buttocks to add size and shape.",
	},
	{
		id: "body-lift",
		surgical: true,
		label: "Body lift",
		supersedes: ["tummy-tuck", "buttock-lift", "liposuction", "thigh-lift"],
		match: [
			/\bbody ?lift\b/,
			/\bbelt lipectomy\b/,
			// Only when the whole name is the weight-loss phrase; "Tummy tuck
			// after weight loss" is a tummy tuck.
			/^(body contouring )?(after|post) (massive )?weight loss( surgery)?$/,
		],
		description:
			"A body lift removes loose skin and fat around the abdomen, hips, thighs and buttocks, usually after major weight loss.",
	},
	{
		id: "thigh-lift",
		surgical: true,
		label: "Thigh lift",
		match: [/\bthigh ?lift\b/, /\bthighplasty\b/],
		description:
			"A thigh lift removes extra skin and fat from the inner or outer thighs to tighten and reshape them.",
	},
	{
		id: "arm-lift",
		surgical: true,
		label: "Arm lift (brachioplasty)",
		supersedes: ["liposuction"],
		match: [/\barm ?lift\b/, /\bbrachioplasty\b/],
		description:
			"An arm lift (brachioplasty) removes loose skin and fat from the upper arms. It leaves a scar along the inner arm or in the armpit.",
	},
	{
		id: "back-lift",
		surgical: true,
		label: "Back lift",
		match: [/\bback lift\b/, /\bbra ?line\b/, /\bback tuck\b/],
		description:
			"A back lift removes loose skin from the upper or mid back, with the scar placed where a bra strap sits.",
	},
	{
		id: "calf-implants",
		surgical: true,
		label: "Calf augmentation",
		supersedes: ["fat-transfer"],
		match: [/\bcalf (implants?|augmentation)\b/],
		description:
			"Calf augmentation adds shape to the lower legs using soft silicone implants or your own fat.",
	},
	{
		id: "fat-transfer",
		surgical: true,
		label: "Fat transfer (fat grafting)",
		match: [/\bfat (transfer|graft(ing)?|grafts|injections?)\b/, /\blipofilling\b/],
		description:
			"Fat transfer takes fat from one area with liposuction, purifies it and injects it into another area, such as the face, breasts or buttocks.",
	},

	// ── Face surgery ────────────────────────────────────────────────────────
	{
		id: "facelift",
		surgical: true,
		label: "Facelift",
		supersedes: ["neck-lift"],
		match: [/\bface ?lifts?\b/, /\brhytidectomy\b/, /\bface (and )?neck lift\b/],
		exclude: [/\bliquid\b/, /\bthreads?\b/, /\bvampire\b/],
		description:
			"A facelift tightens the deeper tissues and removes extra skin of the lower face and jaw to reduce sagging. It is often combined with a neck lift.",
	},
	{
		id: "neck-lift",
		surgical: true,
		label: "Neck lift",
		match: [/\bneck ?lift\b/, /\bplatysmaplasty\b/],
		description:
			"A neck lift removes extra skin and fat under the chin and jaw and tightens the neck muscles for a smoother neck line.",
	},
	{
		id: "brow-lift",
		surgical: true,
		label: "Brow lift",
		match: [/\bbrow ?lift\b/, /\bforehead lift\b/],
		exclude: [/\b(botox|tox|neurotoxin|dysport|chemical|threads?|lamination)\b/],
		description:
			"A brow lift raises sagging eyebrows and smooths forehead lines, using small incisions in the hairline or scalp.",
	},
	{
		id: "forehead-reduction",
		surgical: true,
		label: "Forehead reduction",
		match: [/\bforehead reduction\b/, /\bhairline lowering\b/],
		description:
			"Forehead reduction, or hairline lowering, removes a strip of forehead skin and moves the hairline forward to shorten the forehead.",
	},
	{
		id: "blepharoplasty",
		surgical: true,
		label: "Eyelid surgery (blepharoplasty)",
		match: [
			/\bblepharoplast/,
			/\bblepharocanthoplast/,
			/\bbleph\b/,
			// A bare "Upper Eyelid(s)" means surgery; "Eyelid Filler", "Eyelid
			// PRP" or "Eyelid Rejuvenation" do not.
			/^(upper|lower|4|quad)?( (and|or) (upper|lower))? ?eye ?lids?( (both|bilateral|only))?$/,
			/\beye ?lids? (lipo\w*|fat)\b/,
			/\beye ?lids? (surgery|lift|tuck|plastic)/,
			/\bcanthopexy\b/,
			/\bcanthoplasty\b/,
		],
		// "Eyelid Lift with Plasma Pen" or a laser eyelid lift is non-surgical
		// skin tightening; "Laser Blepharoplasty" is still surgery.
		exclude: [/\bplasma\b/, /\bpen\b/, /\bfibroblast\b/, /\bthreads?\b/, /^(?!.*\bbleph).*\blaser\b/],
		description:
			"Eyelid surgery (blepharoplasty) removes or repositions extra skin and fat on the upper or lower eyelids to reduce drooping or puffiness.",
	},
	{
		id: "rhinoplasty",
		surgical: true,
		label: "Rhinoplasty (nose surgery)",
		supersedes: ["septoplasty"],
		match: [/\brhinoplast/, /\brhino\b/, /\bsepto ?rhino/, /\bnose (job|surgery|reshaping)\b/, /\bnostril\b/],
		exclude: [/\bliquid\b/, /\bfillers?\b/],
		description:
			"Rhinoplasty is surgery to reshape the nose, for example to change its size, profile or tip. It can also be done to improve breathing.",
	},
	{
		id: "septoplasty",
		surgical: true,
		label: "Septoplasty",
		match: [/\bseptoplasty\b/],
		description:
			"Septoplasty straightens the wall inside the nose, called the septum, to improve breathing.",
	},
	{
		id: "otoplasty",
		surgical: true,
		label: "Ear pinning (otoplasty)",
		match: [/\botoplasty\b/, /\bear ?pinning\b/, /\bear surgery\b/, /\bear reduction\b/],
		description:
			"Otoplasty, or ear pinning, reshapes the ears or sets them closer to the head.",
	},
	{
		id: "earlobe-repair",
		surgical: true,
		label: "Earlobe repair",
		supersedes: ["otoplasty"],
		match: [/\bear ?lobes?\b/],
		exclude: [/\bfiller\b/],
		description:
			"Earlobe repair stitches a torn or stretched earlobe back into shape, usually in the office with local numbing.",
	},
	{
		id: "chin-implant",
		surgical: true,
		label: "Chin augmentation",
		match: [/\bchin (implants?|augmentation)\b/, /\bgenioplasty\b/, /\bmentoplasty\b/],
		description:
			"Chin augmentation makes the chin more prominent, usually with a small implant placed through a hidden incision.",
	},
	{
		id: "cheek-implants",
		surgical: true,
		label: "Cheek implants",
		match: [/\bcheek implants?\b/],
		description:
			"Cheek implants are small solid implants placed over the cheekbones to add fullness to the mid-face.",
	},
	{
		id: "buccal-fat-removal",
		surgical: true,
		label: "Buccal fat removal",
		match: [/\bbuccal\b/],
		exclude: [/\bfillers?\b/, /\bmassage\b/],
		description:
			"Buccal fat removal takes out some of the fat pads inside the cheeks through a small cut inside the mouth, to slim the lower cheeks.",
	},
	{
		id: "lip-lift",
		surgical: true,
		label: "Lip lift",
		match: [/\blip lift\b/, /\bbullhorn\b/],
		exclude: [/\b(botox|tox|neurotoxin|dysport|fillers?|threads?)\b/],
		description:
			"A lip lift removes a small strip of skin under the nose to shorten the space above the upper lip, so more of the lip shows.",
	},
	{
		id: "tracheal-shave",
		surgical: true,
		label: "Tracheal shave",
		match: [/\btracheal shave\b/, /\bchondrolaryngoplasty\b/],
		description:
			"A tracheal shave reduces the size of the Adam's apple by shaving down the cartilage through a small incision in the neck.",
	},
	{
		id: "hair-transplant",
		surgical: true,
		label: "Hair transplant",
		match: [
			/\bhair transplants?\b/,
			/\bfue\b/,
			/\bdhi\b/,
			/\bneograft\b/,
			/\bsmartgraft\b/,
			/\bhair restoration\b.*\bgrafts?\b/,
			/\b(beard|eyebrow) transplant\b/,
		],
		description:
			"A hair transplant moves hair follicles from an area with plenty of hair, usually the back of the head, to areas that are thinning.",
	},

	// ── Intimate ────────────────────────────────────────────────────────────
	{
		id: "labiaplasty",
		surgical: true,
		label: "Labiaplasty",
		supersedes: ["vaginal-rejuvenation"],
		match: [/\blabiaplasty\b/, /\blabioplasty\b/],
		description:
			"Labiaplasty is surgery to reduce or reshape the labia, the folds of skin around the vaginal opening.",
	},
	{
		id: "vaginoplasty",
		surgical: true,
		label: "Vaginoplasty",
		match: [/\bvaginoplasty\b/],
		description:
			"Vaginoplasty is surgery on the vaginal canal. In cosmetic clinics it usually means tightening the canal and the surrounding muscles.",
	},
	{
		id: "vaginal-rejuvenation",
		label: "Vaginal rejuvenation",
		match: [/\bvaginal rejuvenation\b/, /\bfeminine rejuvenation\b/],
		description:
			"Vaginal rejuvenation covers treatments for the vaginal area, often using radiofrequency or laser energy. The exact treatment varies by clinic.",
	},
];
