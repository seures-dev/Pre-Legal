import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { NdaGenerator } from "@/components/NdaGenerator";
import type { Catalog } from "@/lib/nda";

export const metadata: Metadata = {
  title: "Pre-Legal — NDA Generator",
  description: "Fill in your Mutual NDA and export a signature-ready PDF.",
};

// Data now comes from the backend API (PL-4), not the filesystem, so this
// route can no longer be prerendered as static content at build time.
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

async function loadCatalog(): Promise<Catalog> {
  const response = await fetch(`${BACKEND_URL}/api/catalog`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load catalog from backend: ${response.status}`);
  }
  return response.json();
}

async function loadTemplateMarkdown(templateId: string): Promise<string> {
  const response = await fetch(`${BACKEND_URL}/api/templates/${templateId}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Failed to load template from backend: ${response.status}`);
  }
  const body = await response.json();
  return body.markdown as string;
}

export default async function GeneratorPage() {
  const catalog = await loadCatalog();
  const template = catalog.templates.find((item) => item.id === "mutual-nda");

  if (!template) {
    notFound();
  }

  const templateMarkdown = await loadTemplateMarkdown(template.id);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
          {template.name}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Version {template.version} · Source: {template.source} · Free to use
          under CC BY 4.0
        </p>
      </div>
      <NdaGenerator template={template} templateMarkdown={templateMarkdown} />
    </div>
  );
}
