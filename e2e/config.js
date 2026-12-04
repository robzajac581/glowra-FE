// Shared constants for the Playwright smoke suite (GLO-126).
//
// The e2e build points both APIs at hosts under .test, a reserved TLD that
// never resolves, so a request the mocks miss can't reach a real server.
// Every request is still routed through e2e/mockApi.js, which answers these
// hosts from fixtures and aborts anything else that isn't the local server.

const PORT = Number(process.env.E2E_PORT) || 4173;

module.exports = {
	PORT,
	BASE_URL: `http://127.0.0.1:${PORT}`,
	BUILD_DIR: "build-e2e",
	API_URL: "http://search-api.e2e.test",
	BOOKING_API_URL: "http://contact-request-api.e2e.test",
};
