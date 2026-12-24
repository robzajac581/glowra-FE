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

test("renders nothing without photos", () => {
	const { container } = render(<Gallery photos={[]} clinicName="X" />);
	expect(container).toBeEmptyDOMElement();
});
