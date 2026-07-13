import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatPanel } from "./ChatPanel";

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

function setup(templateId: string | null = null) {
  const user = userEvent.setup();
  const onExtractedFields = vi.fn();
  const onTemplateSelected = vi.fn();
  render(
    <ChatPanel
      templateId={templateId}
      values={{}}
      onExtractedFields={onExtractedFields}
      onTemplateSelected={onTemplateSelected}
    />,
  );
  return { user, onExtractedFields, onTemplateSelected };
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
      chatBody("Hi! Which document would you like?"),
    );
    setup();

    expect(await screen.findByText("Hi! Which document would you like?")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({ method: "POST" }),
    );
    const [, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse(options.body as string);
    expect(body).toEqual({ template_id: null, messages: [], known_fields: {} });
  });

  it("sends the currently selected template_id when the parent already resolved one", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Let's fill out your NDA.", "mutual-nda"),
    );
    setup("mutual-nda");

    await screen.findByText("Let's fill out your NDA.");
    const [, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = JSON.parse(options.body as string);
    expect(body.template_id).toBe("mutual-nda");
  });

  it("applies extracted_fields from the greeting turn", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Hi!", "mutual-nda", { company_1: "Acme" }),
    );
    const { onExtractedFields } = setup("mutual-nda");

    await waitFor(() => expect(onExtractedFields).toHaveBeenCalledWith({ company_1: "Acme" }));
  });

  it("shows an error message when the greeting request fails", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(jsonResponse({}, false, 503));
    setup();

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the assistant/i);
  });
});

describe("ChatPanel document routing", () => {
  it("calls onTemplateSelected once the assistant resolves a document", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Great, let's fill out an NDA.", "mutual-nda"),
    );
    const { onTemplateSelected } = setup();

    await waitFor(() => expect(onTemplateSelected).toHaveBeenCalledWith("mutual-nda"));
  });

  it("does not call onTemplateSelected while the assistant is still routing", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Which document would you like?"),
    );
    const { onTemplateSelected } = setup();

    await screen.findByText("Which document would you like?");
    expect(onTemplateSelected).not.toHaveBeenCalled();
  });

  it("keeps the conversation going across the routing-to-selected transition without resetting it", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Which document would you like?"),
    );
    const { rerender, user } = (() => {
      const onExtractedFields = vi.fn();
      const onTemplateSelected = vi.fn();
      const utils = render(
        <ChatPanel
          templateId={null}
          values={{}}
          onExtractedFields={onExtractedFields}
          onTemplateSelected={onTemplateSelected}
        />,
      );
      return { ...utils, user: userEvent.setup() };
    })();
    await screen.findByText("Which document would you like?");

    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      chatBody("Great, starting your NDA. What's your company name?", "mutual-nda"),
    );
    await user.type(screen.getByLabelText("Message"), "An NDA please");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Great, starting your NDA. What's your company name?");

    // Simulate the parent passing down the now-resolved templateId — the
    // conversation transcript above must still be visible, not reset.
    rerender(
      <ChatPanel
        templateId="mutual-nda"
        values={{}}
        onExtractedFields={vi.fn()}
        onTemplateSelected={vi.fn()}
      />,
    );
    expect(screen.getByText("Which document would you like?")).toBeInTheDocument();
    expect(
      screen.getByText("Great, starting your NDA. What's your company name?"),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("ChatPanel sending messages", () => {
  it("appends the user's message and the assistant's reply after sending", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatBody("Hi! Company name?", "mutual-nda"))
      .mockResolvedValueOnce(
        chatBody("Great, and the effective date?", "mutual-nda", { company_1: "Acme" }),
      );
    const { user } = setup("mutual-nda");
    await screen.findByText("Hi! Company name?");

    await user.type(screen.getByLabelText("Message"), "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Acme")).toBeInTheDocument();
    expect(await screen.findByText("Great, and the effective date?")).toBeInTheDocument();
  });

  it("sends the full conversation history and known fields on the second turn", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatBody("Hi! Company name?", "mutual-nda"))
      .mockResolvedValueOnce(chatBody("Thanks!", "mutual-nda"));
    const { user } = setup("mutual-nda");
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
      .mockResolvedValueOnce(chatBody("Hi!", "mutual-nda"))
      .mockResolvedValueOnce(chatBody("Thanks!", "mutual-nda"));
    const { user } = setup("mutual-nda");
    await screen.findByText("Hi!");

    const input = screen.getByLabelText("Message");
    await user.type(input, "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("returns focus to the input after a turn completes", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatBody("Hi!", "mutual-nda"))
      .mockResolvedValueOnce(chatBody("Thanks!", "mutual-nda"));
    const { user } = setup("mutual-nda");
    await screen.findByText("Hi!");

    const input = screen.getByLabelText("Message");
    await user.type(input, "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Thanks!");

    await waitFor(() => expect(input).toHaveFocus());
  });

  it("disables the send button while the input is empty", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(chatBody("Hi!", "mutual-nda"));
    setup("mutual-nda");
    await screen.findByText("Hi!");

    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("shows an error and keeps the failed message out of a crash loop when sending fails", async () => {
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(chatBody("Hi!", "mutual-nda"))
      .mockResolvedValueOnce(jsonResponse({}, false, 502));
    const { user } = setup("mutual-nda");
    await screen.findByText("Hi!");

    await user.type(screen.getByLabelText("Message"), "Acme");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the assistant/i);
  });
});
