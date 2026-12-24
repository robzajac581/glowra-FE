import { render, screen } from "@testing-library/react";
import PromotionalPriceBadge from "./PromotionalPriceBadge";

describe("PromotionalPriceBadge", () => {
	it("labels a promotional price", () => {
		render(<PromotionalPriceBadge isPromotional />);
		expect(screen.getByText("Promotional").getAttribute("title")).toMatch(/^Promotional price: /);
	});

	it.each([false, null, undefined, 1, "true"])("renders nothing for %p", (value) => {
		const { container } = render(<PromotionalPriceBadge isPromotional={value} />);
		expect(container.innerHTML).toBe("");
	});
});
