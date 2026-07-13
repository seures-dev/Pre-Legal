"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";

interface DocumentSummary {
  id: number;
  template_id: string;
  title: string;
  updated_at: string;
}

interface MyDocumentsProps {
  refreshKey: number;
  onSelect: (documentId: number) => void;
}

export function MyDocuments({ refreshKey, onSelect }: MyDocumentsProps) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/documents")
      .then((response) => (response.ok ? response.json() : []))
      .then((data: DocumentSummary[]) => {
        if (!cancelled) setDocuments(data);
      })
      .catch(() => {
        if (!cancelled) setDocuments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (documents.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]">
      <h3 className="text-sm font-semibold text-black dark:text-zinc-50">My Documents</h3>
      <ul className="flex flex-col gap-1">
        {documents.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => onSelect(doc.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-zinc-600 transition-colors hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.06]"
            >
              <FileText size={14} aria-hidden className="shrink-0" />
              <span className="truncate">{doc.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
