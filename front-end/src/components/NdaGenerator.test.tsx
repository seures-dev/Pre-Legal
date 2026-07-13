import { afterEach, describe, expect, it, vi } from "vitest";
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
    { id: "company_1", label: "First Party", type: "string", placeholder: "e.g., Bananas Inc." },
    { id: "company_2", label: "Second Party", type: "string", placeholder: "e.g., Mangoes Inc." },
    { id: "governing_law", label: "Governing Law", type: "string" },
  ],
};

const templateMarkdown =
  "# Mutual NDA\n\nBetween {{company_1}} and {{company_2}}.\n\nGoverning Law: {{governing_law}}\n";

let writeTextMock: ReturnType<typeof vi.fn>;

function setup() {
  const user = userEvent.setup();
  // Defined after userEvent.setup(), which installs its own navigator.clipboard
  // stub for copy/paste emulation and would otherwise clobber this one.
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

afterEach(() => {
  vi.clearAllMocks();
});

describe("NdaGenerator initial render", () => {
  it("shows bracketed placeholders for every unfilled variable", () => {
    const { preview } = setup();
    expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Second Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Governing Law\]/)).toBeInTheDocument();
  });

  it("renders a form field for every catalog variable", () => {
    setup();
    expect(screen.getByLabelText("First Party")).toBeInTheDocument();
    expect(screen.getByLabelText("Second Party")).toBeInTheDocument();
    expect(screen.getByLabelText("Governing Law")).toBeInTheDocument();
  });
});

describe("NdaGenerator reactivity", () => {
  it("instantly reflects typed input in the preview pane", async () => {
    const { user, preview } = setup();
    await user.type(screen.getByLabelText("First Party"), "Bananas Inc.");
    expect(within(preview).getByText(/Bananas Inc\./)).toBeInTheDocument();
    expect(within(preview).queryByText(/\[First Party\]/)).not.toBeInTheDocument();
  });

  it("keeps unrelated fields as bracketed placeholders while one field is filled", async () => {
    const { user, preview } = setup();
    await user.type(screen.getByLabelText("First Party"), "Acme");
    expect(within(preview).getByText(/\[Second Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Governing Law\]/)).toBeInTheDocument();
  });

  it("updates the preview again as more characters are typed", async () => {
    const { user, preview } = setup();
    const input = screen.getByLabelText("Governing Law");
    await user.type(input, "Del");
    expect(within(preview).getByText(/Governing Law: Del/)).toBeInTheDocument();
    await user.type(input, "aware");
    expect(within(preview).getByText(/Governing Law: Delaware/)).toBeInTheDocument();
  });
});

describe("NdaGenerator clear form", () => {
  it("resets every field back to its bracketed placeholder", async () => {
    const { user, preview } = setup();
    await user.type(screen.getByLabelText("First Party"), "Acme");
    await user.type(screen.getByLabelText("Governing Law"), "Delaware");

    await user.click(screen.getByRole("button", { name: /clear form/i }));

    expect(screen.getByLabelText("First Party")).toHaveValue("");
    expect(screen.getByLabelText("Governing Law")).toHaveValue("");
    expect(within(preview).getByText(/\[First Party\]/)).toBeInTheDocument();
    expect(within(preview).getByText(/\[Governing Law\]/)).toBeInTheDocument();
  });
});

describe("NdaGenerator copy text", () => {
  it("copies the rendered preview text to the clipboard", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /copy text/i }));
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    const [copiedText] = writeTextMock.mock.calls[0];
    expect(copiedText).toContain("[First Party]");
  });

  it("shows transient confirmation after a successful copy", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /copy text/i }));
    expect(await screen.findByRole("button", { name: /copied/i })).toBeInTheDocument();
  });
});

describe("NdaGenerator PDF export", () => {
  it("invokes html2pdf against the preview element with the template id as the filename", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /download pdf/i }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ filename: "mutual-nda.pdf" }),
    );
    expect(from).toHaveBeenCalledWith(screen.getByTestId("nda-preview"));
  });

  it("generates a PDF even when every field is still empty (boundary: blank form)", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it("disables the download button while generation is in progress", async () => {
    let resolveSave: () => void = () => {};
    save.mockImplementationOnce(
      () => new Promise<void>((resolve) => (resolveSave = resolve)),
    );
    const { user } = setup();
    const button = screen.getByRole("button", { name: /download pdf/i });

    await user.click(button);
    expect(button).toBeDisabled();

    resolveSave();
    await waitFor(() => expect(button).not.toBeDisabled());
  });

  it("shows an error message if PDF generation fails", async () => {
    save.mockRejectedValueOnce(new Error("canvas render failed"));
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not generate the pdf/i);
  });
});
