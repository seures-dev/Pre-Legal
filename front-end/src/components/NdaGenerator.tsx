"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Copy, Download, RotateCcw, Save } from "lucide-react";
import {
  fillTemplate,
  getInitialFormValues,
  type Catalog,
  type FormValues,
  type TemplateDefinition,
} from "@/lib/nda";
import { useAuth } from "@/lib/useAuth";
import { ChatPanel } from "@/components/ChatPanel";
import { NdaPreview } from "@/components/NdaPreview";
import { MyDocuments } from "@/components/MyDocuments";

interface NdaGeneratorProps {
  catalog: Catalog;
}

type PdfStatus = "idle" | "generating" | "error";
type SaveStatus = "idle" | "saving" | "saved" | "error";

async function fetchTemplateMarkdown(templateId: string): Promise<string> {
  const response = await fetch(`/api/templates/${templateId}`);
  if (!response.ok) {
    throw new Error(`Failed to load template: ${response.status}`);
  }
  const body = await response.json();
  return body.markdown as string;
}

export function NdaGenerator({ catalog }: NdaGeneratorProps) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [template, setTemplate] = useState<TemplateDefinition | null>(null);
  const [templateMarkdown, setTemplateMarkdown] = useState("");
  const [values, setValues] = useState<FormValues>({});
  const [copied, setCopied] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>("idle");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [chatResetKey, setChatResetKey] = useState(0);
  const [documentsRefreshKey, setDocumentsRefreshKey] = useState(0);
  const previewRef = useRef<HTMLDivElement>(null);

  const filledMarkdown = useMemo(
    () => (template ? fillTemplate(templateMarkdown, template, values) : ""),
    [template, templateMarkdown, values],
  );

  function loadTemplateInto(templateId: string, initialValues: FormValues) {
    const resolved = catalog.templates.find((t) => t.id === templateId);
    if (!resolved) return;
    setTemplate(resolved);
    setValues(initialValues);
    fetchTemplateMarkdown(templateId)
      .then(setTemplateMarkdown)
      .catch(() => {
        // The chat's own error handling already surfaces connectivity issues;
        // the preview simply stays empty if this fetch fails.
      });
  }

  function handleTemplateSelected(templateId: string) {
    if (template?.id === templateId) return;
    const resolved = catalog.templates.find((t) => t.id === templateId);
    if (!resolved) return;
    loadTemplateInto(templateId, getInitialFormValues(resolved));
  }

  function handleExtractedFields(fields: Record<string, string>) {
    setValues((current) => ({ ...current, ...fields }));
  }

  function handleRestartChat() {
    setTemplate(null);
    setTemplateMarkdown("");
    setValues({});
    setCopied(false);
    // Remounts ChatPanel, discarding its in-progress conversation.
    setChatResetKey((key) => key + 1);
  }

  async function handleLoadDocument(documentId: number) {
    const response = await fetch(`/api/documents/${documentId}`);
    if (!response.ok) return;
    const doc = await response.json();
    loadTemplateInto(doc.template_id, doc.values);
    // Fresh ChatPanel, but it already knows the template and values, so it
    // continues in field-collection mode instead of asking to route again.
    setChatResetKey((key) => key + 1);
  }

  async function handleCopy() {
    const text = previewRef.current?.innerText ?? filledMarkdown;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSave() {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!template) return;
    setSaveStatus("saving");
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: template.id,
          title: `${template.name} — ${new Date().toLocaleDateString()}`,
          values,
        }),
      });
      if (!response.ok) throw new Error();
      setSaveStatus("saved");
      setDocumentsRefreshKey((key) => key + 1);
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleDownloadPdf() {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!previewRef.current || !template) return;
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
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-end gap-3 text-sm text-zinc-600 dark:text-zinc-400">
        {authLoading ? null : user ? (
          <span>Signed in as {user.email}</span>
        ) : (
          <>
            <Link href="/login" className="underline">
              Sign in
            </Link>
            <Link href="/signup" className="underline">
              Create account
            </Link>
          </>
        )}
      </div>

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
          {user ? (
            <MyDocuments refreshKey={documentsRefreshKey} onSelect={handleLoadDocument} />
          ) : null}
          <ChatPanel
            key={chatResetKey}
            templateId={template?.id ?? null}
            values={values}
            onExtractedFields={handleExtractedFields}
            onTemplateSelected={handleTemplateSelected}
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
                disabled={!template}
                className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.145] dark:text-zinc-400 dark:hover:bg-white/[.06]"
              >
                {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                {copied ? "Copied" : "Copy text"}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!template || saveStatus === "saving"}
                className="flex items-center gap-1.5 rounded-full border border-black/[.08] px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.145] dark:text-zinc-400 dark:hover:bg-white/[.06]"
              >
                <Save size={14} aria-hidden />
                {saveStatus === "saving"
                  ? "Saving…"
                  : saveStatus === "saved"
                    ? "Saved"
                    : "Save"}
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={!template || pdfStatus === "generating"}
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
          {saveStatus === "error" ? (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              Could not save the document. Please try again.
            </p>
          ) : null}
          {template ? (
            <NdaPreview ref={previewRef} markdown={filledMarkdown} />
          ) : (
            <div className="flex min-h-[28rem] items-center justify-center rounded-xl border border-dashed border-black/[.08] p-8 text-center text-sm text-zinc-500 dark:border-white/[.145] dark:text-zinc-400">
              Tell the assistant which document you need — the preview appears here once
              it&rsquo;s picked.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
