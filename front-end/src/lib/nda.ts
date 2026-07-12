export type VariableType = "string" | "date" | "select";

export interface TemplateVariable {
  id: string;
  label: string;
  type: VariableType;
  placeholder?: string;
  options?: string[];
}

export interface TemplateDefinition {
  id: string;
  name: string;
  version: string;
  source: string;
  file_path: string;
  variables: TemplateVariable[];
}

export interface Catalog {
  templates: TemplateDefinition[];
}

export type FormValues = Record<string, string>;

const TOKEN_PATTERN = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function getInitialFormValues(template: TemplateDefinition): FormValues {
  const values: FormValues = {};
  for (const variable of template.variables) {
    values[variable.id] = "";
  }
  return values;
}

/**
 * Substitutes {{variable_id}} tokens with the current form value, falling back
 * to a bracketed placeholder (e.g. "[Governing Law]") when a field is blank,
 * mirroring Common Paper's own bracket convention for unfilled terms.
 */
export function fillTemplate(
  markdown: string,
  template: TemplateDefinition,
  values: FormValues,
): string {
  const labelById = new Map(template.variables.map((v) => [v.id, v.label]));
  return markdown.replace(TOKEN_PATTERN, (match, id: string) => {
    const value = values[id]?.trim();
    if (value) return value;
    const label = labelById.get(id);
    return label ? `[${label}]` : match;
  });
}
