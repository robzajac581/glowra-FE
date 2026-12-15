import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { getProcedureDescription } from "../utils/procedureDescriptions";

const GUTTER = 16; // px kept clear of the viewport edge (matches page side gutter)
const GAP = 8; // px between the trigger and the popover
const MAX_WIDTH = 320;
const HOVER_CLOSE_DELAY = 150;

/**
 * Work out where the popover goes: below the trigger if it fits, otherwise
 * above, and always clamped horizontally inside the viewport so it is never
 * clipped at 320px widths.
 *
 * @param {DOMRect} trigger
 * @param {number} popoverHeight
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @returns {{ top: number, left: number, width: number }}
 */
export function computePopoverPosition(trigger, popoverHeight, viewportWidth, viewportHeight) {
	const width = Math.max(0, Math.min(MAX_WIDTH, viewportWidth - GUTTER * 2));
	const centered = trigger.left + trigger.width / 2 - width / 2;
	const left = Math.min(Math.max(centered, GUTTER), Math.max(GUTTER, viewportWidth - width - GUTTER));
	const below = trigger.bottom + GAP;
	const fitsBelow = below + popoverHeight <= viewportHeight - GAP;
	const fitsAbove = trigger.top - GAP - popoverHeight >= GAP;
	const top = !fitsBelow && fitsAbove ? trigger.top - GAP - popoverHeight : below;
	return { top, left, width };
}

/**
 * GLO-131 — small "i" button next to a procedure name that opens a short,
 * plain-language explainer from the shared procedure library.
 *
 * - Desktop: opens on hover, and clicking pins it open.
 * - Touch: tap opens; tap outside, the close button or Escape dismisses.
 * - Rendered in a portal with fixed positioning so table overflow never clips
 *   it; it sits below (or above) the trigger, so the row's price stays visible.
 * - No library entry (and no override) renders nothing at all.
 *
 * @param {Object} props
 * @param {string} props.name — procedure name as listed (free text)
 * @param {string} [props.description] — optional override, e.g. a future
 *   clinic-specific description; takes precedence over the library
 * @param {string} [props.className] — classes for the trigger button
 */
const ProcedureInfo = ({ name, description, className }) => {
	const info = getProcedureDescription(name);
	const override = typeof description === "string" ? description.trim() : "";
	const resolved = override
		? { label: info ? info.label : String(name ?? "").trim(), description: override }
		: info;

	const [open, setOpen] = useState(false);
	const [pinned, setPinned] = useState(false);
	const [position, setPosition] = useState(null);
	const buttonRef = useRef(null);
	const popoverRef = useRef(null);
	const closeTimer = useRef(null);
	const popoverId = useId();

	const clearCloseTimer = () => {
		if (closeTimer.current) {
			clearTimeout(closeTimer.current);
			closeTimer.current = null;
		}
	};

	const close = useCallback(() => {
		clearCloseTimer();
		setOpen(false);
		setPinned(false);
		setPosition(null);
	}, []);

	const updatePosition = useCallback(() => {
		if (!buttonRef.current || !popoverRef.current) return;
		setPosition(
			computePopoverPosition(
				buttonRef.current.getBoundingClientRect(),
				popoverRef.current.offsetHeight,
				window.innerWidth,
				window.innerHeight
			)
		);
	}, []);

	useLayoutEffect(() => {
		if (open) updatePosition();
	}, [open, updatePosition]);

	useEffect(() => {
		if (!open) return undefined;
		const onPointerDown = (event) => {
			if (buttonRef.current?.contains(event.target)) return;
			if (popoverRef.current?.contains(event.target)) return;
			close();
		};
		const onKeyDown = (event) => {
			if (event.key === "Escape") {
				close();
				buttonRef.current?.focus();
			}
		};
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		window.addEventListener("resize", updatePosition);
		window.addEventListener("scroll", updatePosition, true);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("resize", updatePosition);
			window.removeEventListener("scroll", updatePosition, true);
		};
	}, [open, close, updatePosition]);

	useEffect(() => clearCloseTimer, []);

	if (!resolved) return null;

	const onHoverStart = (event) => {
		if (event.pointerType !== "mouse") return;
		clearCloseTimer();
		setOpen(true);
	};
	const onHoverEnd = (event) => {
		if (event.pointerType !== "mouse" || pinned) return;
		clearCloseTimer();
		closeTimer.current = setTimeout(close, HOVER_CLOSE_DELAY);
	};
	const onClick = (event) => {
		// The trigger can sit inside a clickable row or card; never navigate.
		event.preventDefault();
		event.stopPropagation();
		clearCloseTimer();
		if (open && !pinned) {
			setPinned(true);
		} else if (open) {
			close();
		} else {
			setOpen(true);
			setPinned(true);
		}
	};

	return (
		<>
			<button
				ref={buttonRef}
				type="button"
				className={cn(
					"inline-flex h-6 w-6 -my-1 flex-shrink-0 items-center justify-center rounded-full",
					"text-gray-400 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
					open && "text-primary",
					className
				)}
				aria-label={`What is ${resolved.label}?`}
				aria-expanded={open}
				aria-controls={open ? popoverId : undefined}
				onClick={onClick}
				onPointerEnter={onHoverStart}
				onPointerLeave={onHoverEnd}
			>
				<svg
					aria-hidden="true"
					width="14"
					height="14"
					viewBox="0 0 16 16"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.5"
				>
					<circle cx="8" cy="8" r="6.75" />
					<path d="M8 7.25v4" strokeLinecap="round" />
					<circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none" />
				</svg>
			</button>
			{open
				? createPortal(
						<div
							ref={popoverRef}
							id={popoverId}
							role="dialog"
							aria-label={resolved.label}
							className="fixed z-[1000] rounded-xl border border-gray-200 bg-white p-4 pr-10 text-left shadow-lg"
							style={{
								top: position ? position.top : 0,
								left: position ? position.left : GUTTER,
								width: position ? position.width : `min(${MAX_WIDTH}px, calc(100vw - ${GUTTER * 2}px))`,
								visibility: position ? "visible" : "hidden",
							}}
							onClick={(event) => event.stopPropagation()}
							onPointerEnter={onHoverStart}
							onPointerLeave={onHoverEnd}
						>
							<p className="mb-1 text-sm font-semibold text-gray-900 normal-case">{resolved.label}</p>
							<p className="text-sm leading-relaxed text-gray-700 normal-case">{resolved.description}</p>
							<button
								type="button"
								className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900"
								aria-label="Close"
								onClick={(event) => {
									event.preventDefault();
									close();
								}}
							>
								<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.75">
									<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeLinecap="round" />
								</svg>
							</button>
						</div>,
						document.body
				  )
				: null}
		</>
	);
};

export default ProcedureInfo;
