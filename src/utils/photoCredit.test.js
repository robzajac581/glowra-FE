import { photoCredit } from "./photoCredit";

test("uses the API's text and link", () => {
	expect(photoCredit({ attribution: "Photo from spa.example", attributionUrl: "https://spa.example/about" })).toEqual({
		href: "https://spa.example/about",
		text: "Photo from spa.example",
	});
});

test.each([null, undefined, "", "  "])("names the site when the text is %p", (attribution) => {
	expect(photoCredit({ attribution, attributionUrl: "http://www.spa.example/a" })).toEqual({
		href: "http://www.spa.example/a",
		text: "Photo from spa.example",
	});
});

test.each([
	null,
	undefined,
	"",
	42,
	"spa.example",
	"/about",
	"//spa.example",
	"javascript:alert(1)",
	" JaVaScRiPt:alert(1)",
	"java\nscript:alert(1)",
	"data:text/html,<script>alert(1)</script>",
	"ftp://spa.example/a.jpg",
])("gives no credit for the URL %p", (attributionUrl) => {
	expect(photoCredit({ attribution: "Photo from spa.example", attributionUrl })).toBeNull();
});

test("gives no credit without a photo", () => {
	expect(photoCredit(undefined)).toBeNull();
});
