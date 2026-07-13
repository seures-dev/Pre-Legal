import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NdaGenerator } from "./NdaGenerator";
import type { TemplateDefinition } from "@/lib/nda";

const save = vi.fn().mockResolvedValue(undefined);
const from = vi.fn(() => ({ save }));
const set = vi.fn(() => ({ from }));
const html2pdfFactory = vi.fn(() => ({ set }));

vi.mock("html2pdf.js", () => ({
  default: (...args: unknown[]) => html2pdfFactory(...args),
}));

const template: TemplateDefinition = {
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
};

const templateMarkdown =
  "# Mutual NDA\n\nBetween {{company_1}} and {{company_2}}.\n\nGoverning Law: {{governing_law}}\n";

function chatResponse(assistant_reply: string, extracted_fields: Record<string, string> = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ assistant_reply, extracted_fields }),
  } as Response;
}

let writeTextMock: ReturnType<typeof vi.fn>;

function setup() {
  const user = userEvent.setup();
  writeTextMock = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: writeTextMock },
    configurable: true,
    writable: true,
  });
  render(<NdaGenerator template={template} templateMarkdown={templateMarkdown} />);
  const preview = screen.getByTestId("nda-preview");
  return { user, preview };
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("NdaGenerator initial render", () => {
  it("shows bracketed placeholders for every field before the assistant replies", () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    const { preview } = setup();
    expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Second Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Governing Law\]/)).toBeInTheDocument();
  });

  it("renders the chat panel and fetches an opening greeting", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatResponse("Hi! What's your company name?"),
    );
    setup();
    expect(await screen.findByText("Hi! What's your company name?")).toBeInTheDocument();
  });
});

describe("NdaGenerator reactivity", () => {
  it("reflects fields extracted from the assistant's greeting in the preview", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatResponse("Nice to meet you, Acme!", { company_1: "Acme" }),
    );
    const { preview } = setup();

    await waitFor(() => expect(within(preview).getByText(/Acme/)).toBeInTheDocument());
    expect(within(preview).getByText(/\[Second Party\]/)).toBeInTheDocument();
  });

  it("merges newly extracted fields with previously known ones instead of overwriting them", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatResponse("Hi!", { company_1: "Acme" }))
      .mockResolvedValueOnce(chatResponse("Got it.", { company_2: "Globex" }));
    const { user, preview } = setup();
    await waitFor(() => expect(within(preview).getByText(/Acme/)).toBeInTheDocument());

    await user.type(screen.getByLabelText("Message"), "Globex is the other party");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(within(preview).getByText(/Globex/)).toBeInTheDocument());
    expect(within(preview).getByText(/Acme/)).toBeInTheDocument();
  });
});

describe("NdaGenerator restart chat", () => {
  it("resets extracted fields and starts a fresh conversation", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatResponse("Hi!", { company_1: "Acme" }))
      .mockResolvedValueOnce(chatResponse("Let's start over — what's your company name?"));
    const { user, preview } = setup();
    await waitFor(() => expect(within(preview).getByText(/Acme/)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /restart chat/i }));

    expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument();
    expect(
      await screen.findByText("Let's start over — what's your company name?"),
    ).toBeInTheDocument();
  });
});

describe("NdaGenerator copy text", () => {
  it("copies the rendered preview text to the clipboard", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.click(screen.getByRole("button", { name: /copy text/i }));
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    const [copiedText] = writeTextMock.mock.calls[0];
    expect(copiedText).toContain("[First Party]");
  });

  it("shows transient confirmation after a successful copy", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.click(screen.getByRole("button", { name: /copy text/i }));
    expect(await screen.findByRole("button", { name: /copied/i })).toBeInTheDocument();
  });
});

describe("NdaGenerator PDF export", () => {
  it("invokes html2pdf against the preview element with the template id as the filename", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.click(screen.getByRole("button", { name: /download pdf/i }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ filename: "mutual-nda.pdf" }),
    );
    expect(from).toHaveBeenCalledWith(screen.getByTestId("nda-preview"));
  });

  it("generates a PDF even when every field is still unfilled (boundary: no conversation yet)", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it("disables the download button while generation is in progress", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    let resolveSave: () => void = () => {};
    save.mockImplementationOnce(
      () => new Promise<void>((resolve) => (resolveSave = resolve)),
    );
    const { user } = setup();
    await screen.findByText("Hi!");
    const button = screen.getByRole("button", { name: /download pdf/i });

    await user.click(button);
    expect(button).toBeDisabled();

    resolveSave();
    await waitFor(() => expect(button).not.toBeDisabled());
  });

  it("shows an error message if PDF generation fails", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatResponse("Hi!"));
    save.mockRejectedValueOnce(new Error("canvas render failed"));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not generate the pdf/i);
  });
});
