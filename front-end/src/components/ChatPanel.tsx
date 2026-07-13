"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import type { FormValues } from "@/lib/nda";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatPanelProps {
  templateId: string | null;
  values: FormValues;
  onExtractedFields: (fields: Record<string, string>) => void;
  onTemplateSelected: (templateId: string) => void;
}

interface ChatTurnResult {
  assistant_reply: string;
  template_id: string | null;
  extracted_fields: Record<string, string>;
}

async function sendChatTurn(
  templateId: string | null,
  messages: ChatMessage[],
  knownFields: FormValues,
): Promise<ChatTurnResult> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      template_id: templateId,
      messages,
      known_fields: knownFields,
    }),
  });
  if (!response.ok) {
    throw new Error(`Chat request failed: ${response.status}`);
  }
  return response.json();
}

export function ChatPanel({
  templateId,
  values,
  onExtractedFields,
  onTemplateSelected,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  // Starts true: the greeting effect below fires on mount and this is the
  // signal it's in flight, so there's no synchronous setState needed there.
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const valuesRef = useRef(values);

  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  function applyResult(result: ChatTurnResult) {
    if (result.template_id) {
      onTemplateSelected(result.template_id);
    }
    if (Object.keys(result.extracted_fields).length > 0) {
      onExtractedFields(result.extracted_fields);
    }
  }

  // Focus (or re-focus) the input whenever a turn finishes, including the
  // very first greeting — never while a request is in flight.
  useEffect(() => {
    if (!isLoading) {
      inputRef.current?.focus();
    }
  }, [isLoading]);

  // Runs once on mount only: sends the opening turn (which starts the
  // document-routing conversation when templateId is still null) and must
  // not re-fire just because the parent later resolves templateId.
  useEffect(() => {
    let cancelled = false;
    sendChatTurn(templateId, [], valuesRef.current)
      .then((result) => {
        if (cancelled) return;
        setMessages([{ role: "assistant", content: result.assistant_reply }]);
        applyResult(result);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't reach the assistant. Try again in a moment.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setIsLoading(true);

    try {
      const result = await sendChatTurn(templateId, nextMessages, valuesRef.current);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: result.assistant_reply },
      ]);
      applyResult(result);
    } catch {
      setError("Couldn't reach the assistant. Try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-[28rem] flex-col gap-3 rounded-xl border border-black/[.08] bg-white p-4 dark:border-white/[.145] dark:bg-zinc-950">
      <div
        className="flex flex-1 flex-col gap-3 overflow-y-auto"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.map((message, index) => (
          <div
            key={index}
            className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${
              message.role === "user"
                ? "self-end bg-foreground text-background"
                : "self-start bg-zinc-100 text-black dark:bg-zinc-900 dark:text-zinc-50"
            }`}
          >
            {message.content}
          </div>
        ))}
        {isLoading ? (
          <div className="self-start text-xs text-zinc-500 dark:text-zinc-400">Thinking…</div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Type your answer…"
          disabled={isLoading}
          aria-label="Message"
          className="flex-1 rounded-full border border-black/[.08] bg-white px-4 py-2 text-sm text-black outline-none focus:border-black/30 dark:border-white/[.145] dark:bg-black dark:text-zinc-50 dark:focus:border-white/40"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          aria-label="Send"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background transition-colors hover:bg-[#383838] disabled:opacity-50 dark:hover:bg-[#ccc]"
        >
          <Send size={16} aria-hidden />
        </button>
      </form>
    </div>
  );
}
