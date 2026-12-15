/**
 * Shared bits for the Vercel Functions in api/ (GLO-135). Files starting
 * with "_" are not deployed as their own endpoints.
 */
const API_BASE_URL = (process.env.REACT_APP_API_URL || "http://localhost:3001").trim().replace(/\/+$/, "");

// Under the default function duration, with room to answer a 503.
const UPSTREAM_TIMEOUT_MS = 8000;

/** Write a { status, headers, body } result from server/seoIndex.js. */
const send = (res, result) => {
	Object.keys(result.headers).forEach((name) => res.setHeader(name, result.headers[name]));
	res.statusCode = result.status;
	res.end(result.body);
};

module.exports = { API_BASE_URL, UPSTREAM_TIMEOUT_MS, send };
