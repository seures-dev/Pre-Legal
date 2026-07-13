import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  fillTemplate,
  getInitialFormValues,
  type Catalog,
  type TemplateDefinition,
} from "./nda";

const template: TemplateDefinition = {
  id: "mutual-nda",
  name: "Mutual Non-Disclosure Agreement",
  version: "1.0",
  source: "Common Paper",
  file_path: "templates/mutual-nda.md",
  variables: [
    { id: "company_1", label: "First Party (Your Company)", type: "string" },
    { id: "company_2", label: "Second Party (Counterparty)", type: "string" },
    { id: "effective_date", label: "Effective Date", type: "date" },
    {
      id: "mnda_term_option",
      label: "MNDA Term",
      type: "select",
      options: ["Expires", "Continues until terminated"],
    },
  ],
};

describe("getInitialFormValues", () => {
  it("returns an empty string for every variable defined on the template", () => {
    expect(getInitialFormValues(template)).toEqual({
      company_1: "",
      company_2: "",
      effective_date: "",
      mnda_term_option: "",
    });
  });

  it("returns an empty object for a template with no variables", () => {
    expect(getInitialFormValues({ ...template, variables: [] })).toEqual({});
  });
});

describe("fillTemplate", () => {
  it("substitutes a token with the matching form value", () => {
    const result = fillTemplate("Party: {{company_1}}", template, {
      company_1: "Bananas Inc.",
    });
    expect(result).toBe("Party: Bananas Inc.");
  });

  it("substitutes multiple distinct tokens in the same document", () => {
    const result = fillTemplate(
      "{{company_1}} and {{company_2}}, effective {{effective_date}}.",
      template,
      { company_1: "Acme", company_2: "Globex", effective_date: "2026-07-12" },
    );
    expect(result).toBe("Acme and Globex, effective 2026-07-12.");
  });

  it("falls back to a bracketed label when the value is empty", () => {
    const result = fillTemplate("Party: {{company_1}}", template, {
      company_1: "",
    });
    expect(result).toBe("Party: [First Party (Your Company)]");
  });

  it("falls back to a bracketed label when the value is whitespace-only", () => {
    const result = fillTemplate("Party: {{company_1}}", template, {
      company_1: "   ",
    });
    expect(result).toBe("Party: [First Party (Your Company)]");
  });

  it("falls back to a bracketed label when the value is missing from the map", () => {
    const result = fillTemplate("Party: {{company_1}}", template, {});
    expect(result).toBe("Party: [First Party (Your Company)]");
  });

  it("leaves the raw token untouched when no matching variable exists", () => {
    const result = fillTemplate("Unknown: {{does_not_exist}}", template, {});
    expect(result).toBe("Unknown: {{does_not_exist}}");
  });

  it("trims surrounding whitespace from a filled value's token match but preserves the value itself", () => {
    const result = fillTemplate("{{ company_1 }}", template, {
      company_1: "Acme",
    });
    expect(result).toBe("Acme");
  });

  it("does not treat plain double curly braces without a variable name as a token", () => {
    const result = fillTemplate("literal {{}} braces", template, {});
    expect(result).toBe("literal {{}} braces");
  });

  it("is a pure function that does not mutate the input values object", () => {
    const values = { company_1: "Acme" };
    fillTemplate("{{company_1}}", template, values);
    expect(values).toEqual({ company_1: "Acme" });
  });

  it("returns the source markdown unchanged when it contains no tokens", () => {
    const markdown = "# Static heading\n\nNo placeholders here.";
    expect(fillTemplate(markdown, template, {})).toBe(markdown);
  });
});

describe("catalog.json (repo-root fixture)", () => {
  const repoRoot = path.join(process.cwd(), "..");
  const catalog: Catalog = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "catalog.json"), "utf-8"),
  );

  it("declares at least two templates (PL-6 multi-template support)", () => {
    expect(catalog.templates.length).toBeGreaterThanOrEqual(2);
  });

  it("declares a mutual-nda template", () => {
    expect(catalog.templates.some((t) => t.id === "mutual-nda")).toBe(true);
  });

  describe.each(catalog.templates.map((t) => [t.id, t] as const))(
    "%s stays in sync with its markdown file",
    (_id, template) => {
      const markdown = fs.readFileSync(path.join(repoRoot, template.file_path), "utf-8");

      it("has at least one variable declared", () => {
        expect(template.variables.length).toBeGreaterThan(0);
      });

      it("references every catalog variable id at least once in the markdown template", () => {
        for (const variable of template.variables) {
          expect(markdown).toContain(`{{${variable.id}}}`);
        }
      });

      it("does not contain any {{token}} in the markdown that is missing from the catalog", () => {
        const tokens = [...markdown.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map(
          (match) => match[1],
        );
        const knownIds = new Set(template.variables.map((v) => v.id));
        for (const token of tokens) {
          expect(knownIds.has(token)).toBe(true);
        }
      });

      it("produces a document with no unresolved {{token}} placeholders once every field is filled", () => {
        const values = Object.fromEntries(template.variables.map((v) => [v.id, "X"]));
        const filled = fillTemplate(markdown, template, values);
        expect(filled).not.toMatch(/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/);
      });
    },
  );
});
