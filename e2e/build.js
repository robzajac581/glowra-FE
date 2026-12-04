#!/usr/bin/env node
/**
 * Builds the app for the Playwright smoke suite into build-e2e/ (GLO-126).
 *
 * Runs react-scripts build directly, not `npm run build`: the npm script's
 * postbuild step prerenders clinics by calling the real search API, and the
 * build wrapper regenerates the sitemap. The e2e build needs neither.
 *
 * Both API URLs point at unresolvable .test hosts, and the Google Maps and
 * PostHog keys are set to empty strings so a local .env can't switch them on
 * (react-scripts never overrides a variable that is already set).
 */
const { API_URL, BOOKING_API_URL, BUILD_DIR } = require("./config");

Object.assign(process.env, {
	NODE_ENV: "production",
	BUILD_PATH: BUILD_DIR,
	REACT_APP_API_URL: API_URL,
	REACT_APP_CONSULTATION_REQUEST_API_URL: BOOKING_API_URL,
	REACT_APP_GOOGLE_MAPS_API_KEY: "",
	REACT_APP_POSTHOG_KEY: "",
	REACT_APP_SITE_URL: "https://www.glowra.com",
	GENERATE_SOURCEMAP: "false",
	// CI=true makes CRA fail the build on lint warnings; lint isn't this suite's job.
	CI: "false",
});

require("react-scripts/scripts/build");
