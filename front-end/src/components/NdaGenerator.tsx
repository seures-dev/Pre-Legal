"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Trash2 } from "lucide-react";
import {
  fillTemplate,
  getInitialFormValues,
  type TemplateDefinition,
} from "@/lib/nda";
import { NdaForm } from "@/components/NdaForm";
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
  const previewRef = useRef<HTMLDivElement>(null);

  const filledMarkdown = useMemo(
    () => fillTemplate(templateMarkdown, template, values),
    [templateMarkdown, template, values],
  );

  function handleChange(id: string, value: string) {
    setValues((current) => ({ ...current, [id]: value }));
  }

  function handleClear() {
    setValues(getInitialFormValues(template));
    setCopied(false);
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
            Fill in the details
          </h2>
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:text-zinc-400 dark:hover:bg-white/[.06]"
          >
            <Trash2 size={14} aria-hidden />
            Clear form
          </button>
        </div>
        <NdaForm variables={template.variables} values={values} onChange={handleChange} />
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
