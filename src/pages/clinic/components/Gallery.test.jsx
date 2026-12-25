import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Gallery from "./Gallery";

// Swiper ships as ES modules only, which Jest can't load here.
jest.mock(
	"swiper/react",
	() => ({
		Swiper: ({ children }) => <div>{children}</div>,
		SwiperSlide: ({ children }) => <div>{children}</div>,
	}),
	{ virtual: true }
);

const photos = [
	{ photoId: 1, urls: { medium: "https://api.test/1" }, width: 800, height: 600 },
	{ photoId: 2, url: "https://api.test/2" },
	{ photoId: 3, url: "https://api.test/3" },
];

test("renders each photo as before", () => {
	render(<Gallery photos={photos} clinicName="GLOW CLINIC" />);
	const first = screen.getByAltText("Glow Clinic gallery 1");
	expect(first).toHaveAttribute("src", "https://api.test/1");
	expect(first).toHaveAttribute("loading", "eager");
	expect(first).toHaveAttribute("referrerpolicy", "no-referrer");
	expect(screen.getByAltText("Glow Clinic gallery 2")).toHaveAttribute("src", "https://api.test/2");
	expect(screen.getByAltText("Glow Clinic gallery 3")).toHaveAttribute("loading", "lazy");
});

test("a photo that fails to load becomes a placeholder; the others stay", () => {
	render(<Gallery photos={photos} clinicName="GLOW CLINIC" />);
	fireEvent.error(screen.getByAltText("Glow Clinic gallery 2"));
	expect(screen.queryByAltText("Glow Clinic gallery 2")).toBeNull();
	expect(
		screen.getByRole("img", { name: "Glow Clinic gallery 2 (photo unavailable)" })
	).toBeInTheDocument();
	expect(screen.getByAltText("Glow Clinic gallery 1")).toBeInTheDocument();
	expect(screen.getByAltText("Glow Clinic gallery 3")).toBeInTheDocument();
});

describe("website photo credit (GLO-158)", () => {
	const sitePhoto = {
		photoId: 4,
		url: "https://api.test/4",
		attribution: "Photo from spa.example",
		attributionUrl: "https://spa.example/about",
	};

	test("links a website photo to the clinic's site, safely", () => {
		render(<Gallery photos={[sitePhoto, ...photos]} clinicName="GLOW CLINIC" />);
		const links = screen.getAllByRole("link");
		expect(links).toHaveLength(1);
		expect(links[0]).toHaveTextContent("Photo from spa.example");
		expect(links[0]).toHaveAttribute("href", "https://spa.example/about");
		expect(links[0]).toHaveAttribute("target", "_blank");
		expect(links[0]).toHaveAttribute("rel", "noopener noreferrer nofollow");
	});

	test("a photo without a link renders the same with or without Google's text", () => {
		const { container: plain } = render(<Gallery photos={[photos[0]]} clinicName="X" />);
		const { container: google } = render(
			<Gallery photos={[{ ...photos[0], attribution: "Jane Doe", attributionUrl: null }]} clinicName="X" />
		);
		expect(google.innerHTML).toBe(plain.innerHTML);
		expect(screen.queryByText("Jane Doe")).toBeNull();
	});

	test("shows no credit for an unsafe link", () => {
		// eslint-disable-next-line no-script-url
		render(<Gallery photos={[{ ...sitePhoto, attributionUrl: "javascript:alert(1)" }]} clinicName="X" />);
		expect(screen.getByAltText("X gallery 1")).toBeInTheDocument();
		expect(screen.queryByText("Photo from spa.example")).toBeNull();
	});

	test("drops the credit when the photo fails to load", () => {
		render(<Gallery photos={[sitePhoto]} clinicName="X" />);
		fireEvent.error(screen.getByAltText("X gallery 1"));
		expect(screen.queryByRole("link")).toBeNull();
	});
});

test("renders nothing without photos", () => {
	const { container } = render(<Gallery photos={[]} clinicName="X" />);
	expect(container).toBeEmptyDOMElement();
});
