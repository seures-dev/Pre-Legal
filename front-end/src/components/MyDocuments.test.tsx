import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MyDocuments } from "./MyDocuments";

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("MyDocuments", () => {
  it("renders nothing while there are no saved documents", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse([]));
    const { container } = render(<MyDocuments refreshKey={0} onSelect={vi.fn()} />);

    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/documents"));
    expect(container).toBeEmptyDOMElement();
  });

  it("lists saved documents once they load", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse([
        { id: 1, template_id: "mutual-nda", title: "Acme NDA", updated_at: "2026-07-13" },
        {
          id: 2,
          template_id: "design-partner-agreement",
          title: "Partner deal",
          updated_at: "2026-07-12",
        },
      ]),
    );
    render(<MyDocuments refreshKey={0} onSelect={vi.fn()} />);

    expect(await screen.findByText("Acme NDA")).toBeInTheDocument();
    expect(screen.getByText("Partner deal")).toBeInTheDocument();
  });

  it("calls onSelect with the document id when clicked", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse([
        { id: 42, template_id: "mutual-nda", title: "Acme NDA", updated_at: "2026-07-13" },
      ]),
    );
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<MyDocuments refreshKey={0} onSelect={onSelect} />);

    await user.click(await screen.findByText("Acme NDA"));
    expect(onSelect).toHaveBeenCalledWith(42);
  });

  it("re-fetches when refreshKey changes", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse([
          { id: 1, template_id: "mutual-nda", title: "New save", updated_at: "2026-07-13" },
        ]),
      );
    const { rerender } = render(<MyDocuments refreshKey={0} onSelect={vi.fn()} />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    rerender(<MyDocuments refreshKey={1} onSelect={vi.fn()} />);

    expect(await screen.findByText("New save")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
