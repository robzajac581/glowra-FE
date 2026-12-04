// Fixture responses for the Playwright smoke suite (GLO-126).
// Shapes follow glowra-search-api app.js (search-index, /api/clinics/:id,
// /providers, /procedures, /photos); search-index is pinned there by
// test/searchIndexShape.test.js. All data is made up.

const { API_URL } = require("./config");

const photo = (id, size) => `${API_URL}/api/photos/proxy/${id}?size=${size}`;

const indexClinic = ({ clinicId, clinicName, address, zipCode, latitude, longitude, rating, reviewCount, photoId, procedures }) => ({
	clinicId,
	clinicName,
	address,
	city: "Miami",
	state: "FL",
	zipCode,
	latitude,
	longitude,
	rating,
	reviewCount,
	clinicCategory: "Medical Spa",
	photoURL: photo(photoId, "medium"),
	galleryPhotos: [photo(photoId, "thumbnail")],
	procedures,
});

const SEARCH_INDEX_CLINICS = [
	indexClinic({
		clinicId: 101,
		clinicName: "Glow Med Spa",
		address: "1 Ocean Dr",
		zipCode: "33139",
		latitude: 25.77,
		longitude: -80.13,
		rating: 4.8,
		reviewCount: 210,
		photoId: 555,
		procedures: [
			{ procedureId: 9001, procedureName: "Botox", price: 12, category: "Injectables", priceUnit: "/unit" },
			{ procedureId: 9002, procedureName: "Lip Filler", price: 650, category: "Injectables" },
			{ procedureId: 9003, procedureName: "HydraFacial", price: 199, category: "Skin" },
		],
	}),
	indexClinic({
		clinicId: 102,
		clinicName: "Sunrise Aesthetics",
		address: "200 Brickell Ave",
		zipCode: "33131",
		latitude: 25.76,
		longitude: -80.19,
		rating: 4.6,
		reviewCount: 88,
		photoId: 556,
		procedures: [
			{ procedureId: 9101, procedureName: "Botox", price: 14, category: "Injectables", priceUnit: "/unit" },
			{ procedureId: 9102, procedureName: "Chemical Peel", price: 150, category: "Skin" },
		],
	}),
];

const searchIndex = (clinics = SEARCH_INDEX_CLINICS) => ({
	clinics,
	meta: {
		totalClinics: clinics.length,
		timestamp: "2026-12-01T00:00:00.000Z",
		filters: { clinicName: null, latitude: null, location: null, longitude: null, procedure: null, radius: null },
	},
});

const CLINIC_101 = {
	clinicId: 101,
	clinicName: "Glow Med Spa",
	address: "1 Ocean Dr",
	city: "Miami",
	state: "FL",
	zipCode: "33139",
	phone: "305-555-0100",
	website: "https://glow-med-spa.example",
	latitude: 25.77,
	longitude: -80.13,
	googleRating: 4.8,
	googleReviewCount: 210,
	rating: 4.8,
	reviewCount: 210,
	reviews: [],
	photo: null,
	logo: null,
	streetView: null,
	description: "A made-up med spa used only by the Glowra smoke tests.",
	workingHours: null,
	businessStatus: "OPERATIONAL",
	category: "Medical Spa",
};

const PROVIDERS_101 = {
	providers: [],
	requiresConsultRequest: true,
	message: "Please request a consult for more info",
};

// The clinic page's /procedures endpoint groups by category and uses id/name.
const PROCEDURES_101 = {
	Injectables: {
		categoryId: 1,
		procedures: [
			{ id: 9001, name: "Botox", price: 12, priceUnit: "/unit" },
			{ id: 9002, name: "Lip Filler", price: 650 },
		],
	},
	Skin: {
		categoryId: 2,
		procedures: [{ id: 9003, name: "HydraFacial", price: 199 }],
	},
};

const PHOTOS_101 = {
	clinicId: 101,
	count: 1,
	photos: [
		{
			photoId: 555,
			url: photo(555, "large"),
			urls: { thumbnail: photo(555, "thumbnail"), medium: photo(555, "medium"), large: photo(555, "large") },
			isPrimary: true,
			displayOrder: 0,
		},
	],
};

// 1x1 transparent PNG, served for every photo-proxy URL so no image request
// ever leaves the browser.
const PNG_1X1 = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
	"base64"
);

module.exports = {
	SEARCH_INDEX_CLINICS,
	searchIndex,
	CLINIC_101,
	PROVIDERS_101,
	PROCEDURES_101,
	PHOTOS_101,
	PNG_1X1,
};
