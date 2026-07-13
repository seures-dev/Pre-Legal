import type { Metadata } from "next";
import { NdaGenerator } from "@/components/NdaGenerator";
import type { Catalog } from "@/lib/nda";

export const metadata: Metadata = {
  title: "Pre-Legal — Document Generator",
  description: "Chat with the assistant to fill in and export a signature-ready document.",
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

export default async function GeneratorPage() {
  const catalog = await loadCatalog();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
          Document Generator
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {catalog.templates.length} document
          {catalog.templates.length === 1 ? "" : "s"} available · Free to use under CC BY 4.0
        </p>
      </div>
      <NdaGenerator catalog={catalog} />
    </div>
  );
}
