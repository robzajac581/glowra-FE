import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import API_BASE_URL from "../../config/api";
import ReviewPage from "./ReviewPage";

// Only the save request is under test; the editor is reduced to two buttons.
jest.mock("./components/DraftClinicPreview", () => () => null);
jest.mock("./components/EditTabs", () => ({ draft, onDraftUpdate, onSave }) => (
	<>
		<button onClick={() => onDraftUpdate({ ...draft, phone: "305-555-0199" })}>change phone</button>
		<button onClick={onSave}>save</button>
	</>
));

const SUBMISSIONS_URL = `${API_BASE_URL}/api/clinic-management/submissions`;
const json = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

beforeEach(() => {
	global.fetch = jest.fn((url) => {
		if (url === SUBMISSIONS_URL) return json({ success: true, draftId: 7 });
		if (url.endsWith("/photos")) return json({ photos: [] });
		return json({ clinicId: 42, clinicName: "Glow Med Spa", city: "Miami", state: "FL", providers: [], procedures: [] });
	});
});

afterEach(() => {
	delete global.fetch;
	localStorage.clear();
});

/** Edit clinic 42, save, and return the request that was sent. */
const saveAnEdit = async () => {
	render(
		<MemoryRouter initialEntries={["/admin/edit-clinic/42"]}>
			<Routes>
				<Route path="/admin/edit-clinic/:clinicId" element={<ReviewPage />} />
				<Route path="/admin/review/:draftId" element={<div>draft saved</div>} />
			</Routes>
		</MemoryRouter>
	);
	fireEvent.click(await screen.findByText("Edit Data"));
	fireEvent.click(screen.getByText("change phone"));
	fireEvent.click(screen.getByText("save"));
	await screen.findByText("draft saved");
	return global.fetch.mock.calls.find(([url]) => url === SUBMISSIONS_URL)[1];
};

test("saving an edit of a live clinic sends the admin token, to our API only", async () => {
	localStorage.setItem("glowra_admin_token", "test-token");
	const request = await saveAnEdit();
	expect(request.method).toBe("POST");
	expect(request.headers).toEqual({ Authorization: "Bearer test-token", "Content-Type": "application/json" });

	const withToken = global.fetch.mock.calls.filter(([, options]) => options?.headers?.Authorization);
	withToken.forEach(([url]) => expect(url.startsWith(`${API_BASE_URL}/`)).toBe(true));
});

test("without a token the save still goes out, with no Authorization header", async () => {
	const request = await saveAnEdit();
	expect(request.headers).toEqual({ "Content-Type": "application/json" });
});
