"use client";

import { forwardRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface NdaPreviewProps {
  markdown: string;
}

export const NdaPreview = forwardRef<HTMLDivElement, NdaPreviewProps>(
  function NdaPreview({ markdown }, ref) {
    return (
      <div
        ref={ref}
        data-testid="nda-preview"
        className="prose prose-sm prose-zinc max-w-none rounded-xl border border-black/[.08] bg-white p-8 dark:border-white/[.145] dark:bg-zinc-950 dark:prose-invert"
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
      </div>
    );
  },
);
