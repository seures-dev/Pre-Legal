import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatPanel } from "./ChatPanel";

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

function setup(onExtractedFields = vi.fn()) {
  const user = userEvent.setup();
  render(
    <ChatPanel templateId="mutual-nda" values={{}} onExtractedFields={onExtractedFields} />,
  );
  return { user, onExtractedFields };
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ChatPanel initial greeting", () => {
  it("fetches and displays a greeting on mount without any user input", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ assistant_reply: "Hi! What's your company name?", extracted_fields: {} }),
    );
    setup();

    expect(await screen.findByText("Hi! What's your company name?")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({ method: "POST" }),
    );
    const [, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse(options.body as string);
    expect(body).toEqual({ template_id: "mutual-nda", messages: [], known_fields: {} });
  });

  it("applies extracted_fields from the greeting turn", async () => {
    const onExtractedFields = vi.fn();
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ assistant_reply: "Hi!", extracted_fields: { company_1: "Acme" } }),
    );
    setup(onExtractedFields);

    await waitFor(() => expect(onExtractedFields).toHaveBeenCalledWith({ company_1: "Acme" }));
  });

  it("shows an error message when the greeting request fails", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse({}, false, 503));
    setup();

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the assistant/i);
  });
});

describe("ChatPanel sending messages", () => {
  it("appends the user's message and the assistant's reply after sending", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Hi! Company name?", extracted_fields: {} }))
      .mockResolvedValueOnce(
        jsonResponse({ assistant_reply: "Great, and the effective date?", extracted_fields: { company_1: "Acme" } }),
      );
    const { user } = setup();
    await screen.findByText("Hi! Company name?");

    await user.type(screen.getByLabelText("Message"), "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Acme")).toBeInTheDocument();
    expect(await screen.findByText("Great, and the effective date?")).toBeInTheDocument();
  });

  it("sends the full conversation history and known fields on the second turn", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Hi! Company name?", extracted_fields: {} }))
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Thanks!", extracted_fields: {} }));
    const { user } = setup();
    await screen.findByText("Hi! Company name?");

    await user.type(screen.getByLabelText("Message"), "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Thanks!");

    const [, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[1];
    const body = JSON.parse(options.body as string);
    expect(body.messages).toEqual([
      { role: "assistant", content: "Hi! Company name?" },
      { role: "user", content: "Acme" },
    ]);
  });

  it("clears the input box after sending", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Hi!", extracted_fields: {} }))
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Thanks!", extracted_fields: {} }));
    const { user } = setup();
    await screen.findByText("Hi!");

    const input = screen.getByLabelText("Message");
    await user.type(input, "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("returns focus to the input after a turn completes", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Hi!", extracted_fields: {} }))
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Thanks!", extracted_fields: {} }));
    const { user } = setup();
    await screen.findByText("Hi!");

    const input = screen.getByLabelText("Message");
    await user.type(input, "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Thanks!");

    await waitFor(() => expect(input).toHaveFocus());
  });

  it("disables the send button while the input is empty", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ assistant_reply: "Hi!", extracted_fields: {} }),
    );
    setup();
    await screen.findByText("Hi!");

    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("shows an error and keeps the failed message out of a crash loop when sending fails", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(jsonResponse({ assistant_reply: "Hi!", extracted_fields: {} }))
      .mockResolvedValueOnce(jsonResponse({}, false, 502));
    const { user } = setup();
    await screen.findByText("Hi!");

    await user.type(screen.getByLabelText("Message"), "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the assistant/i);
  });
});
