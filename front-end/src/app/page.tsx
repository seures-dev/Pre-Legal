import Link from "next/link";
import { ArrowRight } from "lucide-react";

const upcomingFeatures = [
  {
    title: "NDA Generation",
    description:
      "Generate a mutual non-disclosure agreement from a verified, open-source template in minutes.",
  },
  {
    title: "Contract Parsing",
    description:
      "Upload an existing contract and extract its key terms automatically.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-center gap-12 py-32 px-16 bg-white dark:bg-black">
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="text-sm font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
            Pre-Legal
          </h1>
          <p className="max-w-xl text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Empowering businesses with automated, pre-vetted legal documents
            before the attorney review.
          </p>
          <Link
            href="/generator"
            className="flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
          >
            Launch App
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>

        <div className="flex w-full flex-col gap-4 sm:flex-row">
          {upcomingFeatures.map((feature) => (
            <div
              key={feature.title}
              className="flex-1 rounded-xl border border-black/[.08] p-6 dark:border-white/[.145]"
            >
              <h2 className="text-base font-medium text-black dark:text-zinc-50">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
