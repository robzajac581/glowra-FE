import React from "react";
import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import ProcedureInfo, { computePopoverPosition } from "./ProcedureInfo";

// jsdom has no PointerEvent, so set pointerType on the generic event by hand.
// React derives onPointerEnter/Leave from pointerover/pointerout.
const firePointer = (type, element, pointerType) => {
	const native = type === "pointerEnter" ? "pointerOver" : "pointerOut";
	const event = createEvent[native](element);
	Object.defineProperty(event, "pointerType", { value: pointerType });
	fireEvent(element, event);
};

describe("ProcedureInfo", () => {
	it("renders nothing when the procedure has no library entry", () => {
		const { container } = render(<ProcedureInfo name="Underarms" />);
		expect(container).toBeEmptyDOMElement();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("renders nothing for an empty name", () => {
		const { container } = render(<ProcedureInfo name="" />);
		expect(container).toBeEmptyDOMElement();
	});

	it("opens on tap/click and shows the description", () => {
		render(<ProcedureInfo name="Botox 20 units" />);
		const button = screen.getByRole("button", { name: "What is Botox?" });
		expect(screen.queryByRole("dialog")).toBeNull();
		fireEvent.click(button);
		const dialog = screen.getByRole("dialog", { name: "Botox" });
		expect(dialog).toHaveTextContent(/relaxes specific facial muscles/);
		expect(button).toHaveAttribute("aria-expanded", "true");
	});

	it("closes with the close button, Escape and an outside tap", () => {
		render(<ProcedureInfo name="Rhinoplasty" />);
		const button = screen.getByRole("button", { name: /What is Rhinoplasty/ });

		fireEvent.click(button);
		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		expect(screen.queryByRole("dialog")).toBeNull();

		fireEvent.click(button);
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("dialog")).toBeNull();

		fireEvent.click(button);
		fireEvent.pointerDown(document.body);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("does not let the click reach a surrounding link or card", () => {
		const onParentClick = jest.fn();
		render(
			<div onClick={onParentClick}>
				<ProcedureInfo name="Botox" />
			</div>
		);
		fireEvent.click(screen.getByRole("button", { name: "What is Botox?" }));
		fireEvent.click(screen.getByRole("dialog"));
		expect(onParentClick).not.toHaveBeenCalled();
	});

	it("opens on mouse hover and closes shortly after the mouse leaves", () => {
		jest.useFakeTimers();
		try {
			render(<ProcedureInfo name="Botox" />);
			const button = screen.getByRole("button", { name: "What is Botox?" });
			firePointer("pointerEnter", button, "mouse");
			expect(screen.getByRole("dialog")).toBeInTheDocument();
			firePointer("pointerLeave", button, "mouse");
			act(() => {
				jest.advanceTimersByTime(200);
			});
			expect(screen.queryByRole("dialog")).toBeNull();
		} finally {
			jest.useRealTimers();
		}
	});

	it("ignores touch 'hover' so a tap is needed to open", () => {
		render(<ProcedureInfo name="Botox" />);
		firePointer("pointerEnter", screen.getByRole("button", { name: "What is Botox?" }), "touch");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("uses an override description when given, even without a library entry", () => {
		render(<ProcedureInfo name="House Special" description="Our own treatment." />);
		fireEvent.click(screen.getByRole("button", { name: "What is House Special?" }));
		expect(screen.getByRole("dialog")).toHaveTextContent("Our own treatment.");
	});
});

describe("computePopoverPosition", () => {
	const rect = (left, top, size = 24) => ({
		left,
		top,
		width: size,
		height: size,
		right: left + size,
		bottom: top + size,
	});

	it("fits inside a 320px viewport with a 16px gutter", () => {
		const pos = computePopoverPosition(rect(290, 100), 120, 320, 640);
		expect(pos.width).toBe(288);
		expect(pos.left).toBe(16);
		expect(pos.left + pos.width).toBeLessThanOrEqual(320 - 16);
	});

	it("caps width at 320px on wide screens and centers on the trigger", () => {
		const pos = computePopoverPosition(rect(600, 100), 120, 1280, 800);
		expect(pos.width).toBe(320);
		expect(pos.left).toBe(600 + 12 - 160);
		expect(pos.top).toBe(132);
	});

	it("flips above the trigger when there is no room below", () => {
		const pos = computePopoverPosition(rect(100, 600), 120, 375, 700);
		expect(pos.top).toBe(600 - 8 - 120);
	});
});
