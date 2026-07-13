import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NdaGenerator } from "./NdaGenerator";
import type { Catalog } from "@/lib/nda";

const save = vi.fn().mockResolvedValue(undefined);
const from = vi.fn(() => ({ save }));
const set = vi.fn(() => ({ from }));
const html2pdfFactory = vi.fn(() => ({ set }));

vi.mock("html2pdf.js", () => ({
  default: (...args: unknown[]) => html2pdfFactory(...args),
}));

const routerPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, refresh: vi.fn() }),
}));

const catalog: Catalog = {
  templates: [
    {
      id: "mutual-nda",
      name: "Mutual Non-Disclosure Agreement",
      version: "1.0",
      source: "Common Paper",
      file_path: "templates/mutual-nda.md",
      variables: [
        { id: "company_1", label: "First Party", type: "string" },
        { id: "company_2", label: "Second Party", type: "string" },
        { id: "governing_law", label: "Governing Law", type: "string" },
      ],
    },
    {
      id: "design-partner-agreement",
      name: "Design Partner Agreement",
      version: "1.0",
      source: "Common Paper",
      file_path: "templates/design-partner-agreement.md",
      variables: [{ id: "provider_company", label: "Provider - Company", type: "string" }],
    },
  ],
};

const templateMarkdowns: Record<string, string> = {
  "mutual-nda":
    "# Mutual NDA\n\nBetween {{company_1}} and {{company_2}}.\n\nGoverning Law: {{governing_law}}\n",
  "design-partner-agreement": "# Design Partner Agreement\n\nProvider: {{provider_company}}\n",
};

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

function chatBody(
  assistant_reply: string,
  template_id: string | null = null,
  extracted_fields: Record<string, string> = {},
) {
  return jsonResponse({ assistant_reply, template_id, extracted_fields });
}

const loggedInUser = { id: 1, email: "jane@example.com" };

let writeTextMock: ReturnType<typeof vi.fn>;

function setup(chatResponses: Response[], options: { loggedIn?: boolean } = {}) {
  const queue = [...chatResponses];
  const fetchMock = vi.fn((url: string) => {
    if (url === "/api/chat") {
      const next = queue.shift();
      if (!next) throw new Error("No more mocked /api/chat responses queued");
      return Promise.resolve(next);
    }
    if (url === "/api/auth/me") {
      return Promise.resolve(jsonResponse({ user: options.loggedIn ? loggedInUser : null }));
    }
    if (url === "/api/documents") {
      return Promise.resolve(jsonResponse([]));
    }
    if (url.startsWith("/api/templates/")) {
      const id = decodeURIComponent(url.replace("/api/templates/", ""));
      return Promise.resolve(
        jsonResponse({
          id,
          markdown: templateMarkdowns[id],
          template: catalog.templates.find((t) => t.id === id),
        }),
      );
    }
    throw new Error(`Unexpected fetch to ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  const user = userEvent.setup();
  // Defined after userEvent.setup(), which installs its own navigator.clipboard
  // stub for copy/paste emulation and would otherwise clobber this one.
  writeTextMock = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: writeTextMock },
    configurable: true,
    writable: true,
  });

  render(<NdaGenerator catalog={catalog} />);
  return { user };
}

async function setupWithNdaSelected(options: { loggedIn?: boolean } = {}) {
  const utils = setup([chatBody("Great, let's fill out your NDA.", "mutual-nda")], options);
  await screen.findByText("Great, let's fill out your NDA.");
  const preview = screen.getByTestId("nda-preview");
  await waitFor(() =>
    expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument(),
  );
  return utils;
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("NdaGenerator before a document is selected", () => {
  it("shows a placeholder preview and no document yet", async () => {
    setup([chatBody("Hi! Which document would you like?")]);
    expect(
      await screen.findByText(/tell the assistant which document you need/i),
    ).toBeInTheDocument();
  });

  it("disables copy, save, and PDF actions", async () => {
    setup([chatBody("Hi! Which document would you like?")]);
    await screen.findByText("Hi! Which document would you like?");
    expect(screen.getByRole("button", { name: /copy text/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^save$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /download pdf/i })).toBeDisabled();
  });

  it("shows sign in and create account links when logged out", async () => {
    setup([chatBody("Hi! Which document would you like?")]);
    await screen.findByText("Hi! Which document would you like?");
    expect(await screen.findByRole("link", { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create account/i })).toBeInTheDocument();
  });
});

describe("NdaGenerator document selection", () => {
  it("switches the preview to the resolved document once the assistant picks one", async () => {
    setup([chatBody("Great, let's fill out your NDA.", "mutual-nda")]);
    const preview = await screen.findByTestId("nda-preview");

    await waitFor(() =>
      expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument(),
    );
    expect(within(preview).getByText(/\[Governing Law\]/)).toBeInTheDocument();
  });

  it("enables copy and PDF actions once a document is selected, even while logged out", async () => {
    await setupWithNdaSelected();
    expect(screen.getByRole("button", { name: /copy text/i })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /download pdf/i })).not.toBeDisabled();
  });
});

describe("NdaGenerator reactivity", () => {
  it("reflects fields extracted after the document has been selected", async () => {
    setup([
      chatBody("Great, let's fill out your NDA.", "mutual-nda"),
      chatBody("Got it.", "mutual-nda", { company_1: "Acme" }),
    ]);
    const preview = await screen.findByTestId("nda-preview");
    await waitFor(() =>
      expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument(),
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Message"), "Acme is the first party");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(within(preview).getByText(/Acme/)).toBeInTheDocument());
  });
});

describe("NdaGenerator restart chat", () => {
  it("clears the selected document, disables actions again, and starts routing over", async () => {
    const { user } = setup([
      chatBody("Great, let's fill out your NDA.", "mutual-nda"),
      chatBody("Which document would you like?"),
    ]);
    await screen.findByText("Great, let's fill out your NDA.");
    const preview = screen.getByTestId("nda-preview");
    await waitFor(() =>
      expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: /restart chat/i }));

    expect(
      await screen.findByText(/tell the assistant which document you need/i),
    ).toBeInTheDocument();
    expect(await screen.findByText("Which document would you like?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copy text/i })).toBeDisabled();
  });
});

describe("NdaGenerator PLG auth gate", () => {
  it("redirects to /login instead of downloading when logged out", async () => {
    const { user } = await setupWithNdaSelected({ loggedIn: false });
    await user.click(screen.getByRole("button", { name: /download pdf/i }));

    expect(routerPush).toHaveBeenCalledWith("/login");
    expect(save).not.toHaveBeenCalled();
  });

  it("redirects to /login instead of saving when logged out", async () => {
    const { user } = await setupWithNdaSelected({ loggedIn: false });
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(routerPush).toHaveBeenCalledWith("/login");
  });
});

describe("NdaGenerator copy text", () => {
  it("copies the rendered preview text to the clipboard", async () => {
    const { user } = await setupWithNdaSelected();
    await user.click(screen.getByRole("button", { name: /copy text/i }));
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    const [copiedText] = writeTextMock.mock.calls[0];
    expect(copiedText).toContain("[First Party]");
  });
});

describe("NdaGenerator PDF export", () => {
  it("invokes html2pdf against the preview element with the template id as the filename", async () => {
    const { user } = await setupWithNdaSelected({ loggedIn: true });
    await user.click(screen.getByRole("button", { name: /download pdf/i }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ filename: "mutual-nda.pdf" }),
    );
    expect(from).toHaveBeenCalledWith(screen.getByTestId("nda-preview"));
  });

  it("shows an error message if PDF generation fails", async () => {
    save.mockRejectedValueOnce(new Error("canvas render failed"));
    const { user } = await setupWithNdaSelected({ loggedIn: true });

    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not generate the pdf/i);
  });
});

describe("NdaGenerator save", () => {
  it("saves the document and shows a confirmation when logged in", async () => {
    const { user } = await setupWithNdaSelected({ loggedIn: true });

    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(await screen.findByRole("button", { name: /^saved$/i })).toBeInTheDocument();
  });
});
