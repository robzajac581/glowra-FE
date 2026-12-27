import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Footer from "./Footer";

test("credits Overture Maps and Foursquare, with links to the notice and license", () => {
	render(
		<MemoryRouter>
			<Footer />
		</MemoryRouter>
	);
	expect(screen.getByRole("link", { name: "Overture Maps Foundation" }).getAttribute("href")).toBe(
		"https://docs.overturemaps.org/attribution/"
	);
	expect(screen.getByRole("link", { name: "Foursquare" }).getAttribute("href")).toBe(
		"https://opensource.foursquare.com/places-notice-txt/"
	);
	expect(screen.getByRole("link", { name: "Apache 2.0" }).getAttribute("href")).toBe(
		"https://www.apache.org/licenses/LICENSE-2.0"
	);
});
