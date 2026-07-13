"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Copy, Download, RotateCcw } from "lucide-react";
import {
  fillTemplate,
  getInitialFormValues,
  type TemplateDefinition,
} from "@/lib/nda";
import { ChatPanel } from "@/components/ChatPanel";
import { NdaPreview } from "@/components/NdaPreview";

interface NdaGeneratorProps {
  template: TemplateDefinition;
  templateMarkdown: string;
}

type PdfStatus = "idle" | "generating" | "error";

export function NdaGenerator({ template, templateMarkdown }: NdaGeneratorProps) {
  const [values, setValues] = useState(() => getInitialFormValues(template));
  const [copied, setCopied] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("idle");
  const [chatResetKey, setChatResetKey] = useState(0);
  const previewRef = useRef<HTMLDivElement>(null);

  const filledMarkdown = useMemo(
    () => fillTemplate(templateMarkdown, template, values),
    [templateMarkdown, template, values],
  );

  function handleExtractedFields(fields: Record<string, string>) {
    setValues((current) => ({ ...current, ...fields }));
  }

  function handleRestartChat() {
    setValues(getInitialFormValues(template));
    setCopied(false);
    // Remounts ChatPanel, discarding its in-progress conversation.
    setChatResetKey((key) => key + 1);
  }

  async function handleCopy() {
    const text = previewRef.current?.innerText ?? filledMarkdown;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDownloadPdf() {
    if (!previewRef.current) return;
    setPdfStatus("generating");
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      await html2pdf()
        .set({
          filename: `${template.id}.pdf`,
          margin: 15,
          html2canvas: { scale: 2 },
          jsPDF: { unit: "mm", format: "letter", orientation: "portrait" },
        })
        .from(previewRef.current)
        .save();
      setPdfStatus("idle");
    } catch {
      setPdfStatus("error");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">
            Chat with the assistant
          </h2>
          <button
            type="button"
            onClick={handleRestartChat}
            className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:text-zinc-400 dark:hover:bg-white/[.06]"
          >
            <RotateCcw size={14} aria-hidden />
            Restart chat
          </button>
        </div>
        <ChatPanel
          key={chatResetKey}
          templateId={template.id}
          values={values}
          onExtractedFields={handleExtractedFields}
        />
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-8 lg:self-start">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">
            Live preview
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:text-zinc-400 dark:hover:bg-white/[.06]"
            >
              {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
              {copied ? "Copied" : "Copy text"}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfStatus === "generating"}
              className="flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background transition-colors hover:bg-[#383838] disabled:opacity-50 dark:hover:bg-[#ccc]"
            >
              <Download size={14} aria-hidden />
              {pdfStatus === "generating" ? "Preparing…" : "Download PDF"}
            </button>
          </div>
        </div>
        {pdfStatus === "error" ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            Could not generate the PDF. Please try again.
          </p>
        ) : null}
        <NdaPreview ref={previewRef} markdown={filledMarkdown} />
      </div>
    </div>
  );
}
