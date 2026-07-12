"use client";

import type { FormValues, TemplateVariable } from "@/lib/nda";

interface NdaFormProps {
  variables: TemplateVariable[];
  values: FormValues;
  onChange: (id: string, value: string) => void;
}

const fieldClassName =
  "rounded-lg border border-black/[.08] bg-white px-3 py-2 text-sm text-black outline-none focus:border-black/30 dark:border-white/[.145] dark:bg-black dark:text-zinc-50 dark:focus:border-white/40";

export function NdaForm({ variables, values, onChange }: NdaFormProps) {
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => event.preventDefault()}
      aria-label="NDA variable form"
    >
      {variables.map((variable) => (
        <div key={variable.id} className="flex flex-col gap-1.5">
          <label
            htmlFor={variable.id}
            className="text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            {variable.label}
          </label>

          {variable.type === "select" ? (
            <select
              id={variable.id}
              value={values[variable.id] ?? ""}
              onChange={(event) => onChange(variable.id, event.target.value)}
              className={fieldClassName}
            >
              <option value="">{variable.placeholder ?? "Select an option"}</option>
              {variable.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={variable.id}
              type={variable.type === "date" ? "date" : "text"}
              value={values[variable.id] ?? ""}
              placeholder={variable.placeholder}
              onChange={(event) => onChange(variable.id, event.target.value)}
              className={fieldClassName}
            />
          )}
        </div>
      ))}
    </form>
  );
}
