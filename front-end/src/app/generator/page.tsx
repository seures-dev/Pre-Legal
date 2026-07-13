import fs from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { NdaGenerator } from "@/components/NdaGenerator";
import type { Catalog } from "@/lib/nda";

export const metadata: Metadata = {
  title: "Pre-Legal — NDA Generator",
  description: "Fill in your Mutual NDA and export a signature-ready PDF.",
};

const REPO_ROOT = path.join(process.cwd(), "..");

async function loadCatalog(): Promise<Catalog> {
  const raw = await fs.readFile(path.join(REPO_ROOT, "catalog.json"), "utf-8");
  return JSON.parse(raw) as Catalog;
}

async function loadTemplateMarkdown(filePath: string): Promise<string> {
  return fs.readFile(path.join(REPO_ROOT, filePath), "utf-8");
}

export default async function GeneratorPage() {
  const catalog = await loadCatalog();
  const template = catalog.templates.find((item) => item.id === "mutual-nda");

  if (!template) {
    notFound();
  }

  const templateMarkdown = await loadTemplateMarkdown(template.file_path);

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
