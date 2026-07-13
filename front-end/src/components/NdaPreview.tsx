"use client";

import { forwardRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LEGAL_DISCLAIMER } from "@/lib/disclaimer";

interface NdaPreviewProps {
  markdown: string;
}

export const NdaPreview = forwardRef<HTMLDivElement, NdaPreviewProps>(
  function NdaPreview({ markdown }, ref) {
    return (
      <div
        ref={ref}
        data-testid="nda-preview"
        className="rounded-xl border border-black/[.08] bg-white p-8 dark:border-white/[.145] dark:bg-zinc-950"
      >
        <div className="prose prose-sm prose-zinc max-w-none dark:prose-invert">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </div>
        <p
          data-testid="preview-disclaimer"
          className="mt-6 border-t border-black/[.08] pt-4 text-xs text-zinc-500 dark:border-white/[.145] dark:text-zinc-400"
        >
          {LEGAL_DISCLAIMER}
        </p>
      </div>
    );
  },
);
