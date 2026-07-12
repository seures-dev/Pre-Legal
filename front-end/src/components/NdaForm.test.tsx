import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NdaForm } from "./NdaForm";
import type { TemplateVariable } from "@/lib/nda";

const variables: TemplateVariable[] = [
  { id: "company_1", label: "First Party", type: "string", placeholder: "e.g., Bananas Inc." },
  { id: "effective_date", label: "Effective Date", type: "date" },
  {
    id: "mnda_term_option",
    label: "MNDA Term",
    type: "select",
    placeholder: "Select an option",
    options: ["Expires", "Continues until terminated"],
  },
];

function renderForm(overrideValues: Record<string, string> = {}) {
  const onChange = vi.fn();
  render(
    <NdaForm
      variables={variables}
      values={{ company_1: "", effective_date: "", mnda_term_option: "", ...overrideValues }}
      onChange={onChange}
    />,
  );
  return { onChange };
}

describe("NdaForm", () => {
  it("renders one labeled field per catalog variable", () => {
    renderForm();
    expect(screen.getByLabelText("First Party")).toBeInTheDocument();
    expect(screen.getByLabelText("Effective Date")).toBeInTheDocument();
    expect(screen.getByLabelText("MNDA Term")).toBeInTheDocument();
  });

  it("renders a text input for a string variable", () => {
    renderForm();
    const input = screen.getByLabelText("First Party");
    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("placeholder", "e.g., Bananas Inc.");
  });

  it("renders a date input for a date variable", () => {
    renderForm();
    expect(screen.getByLabelText("Effective Date")).toHaveAttribute("type", "date");
  });

  it("renders a select with every option for a select variable", () => {
    renderForm();
    const select = screen.getByLabelText("MNDA Term");
    expect(select.tagName).toBe("SELECT");
    expect(screen.getByRole("option", { name: "Expires" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Continues until terminated" }),
    ).toBeInTheDocument();
  });

  it("reflects the current value passed in via props", () => {
    renderForm({ company_1: "Acme" });
    expect(screen.getByLabelText("First Party")).toHaveValue("Acme");
  });

  it("calls onChange with the field id and new value when a text field is typed into", async () => {
    const { onChange } = renderForm();
    await userEvent.type(screen.getByLabelText("First Party"), "A");
    expect(onChange).toHaveBeenCalledWith("company_1", "A");
  });

  it("calls onChange when a select field changes", async () => {
    const { onChange } = renderForm();
    await userEvent.selectOptions(screen.getByLabelText("MNDA Term"), "Expires");
    expect(onChange).toHaveBeenCalledWith("mnda_term_option", "Expires");
  });

  it("renders no fields for an empty variable list", () => {
    render(<NdaForm variables={[]} values={{}} onChange={vi.fn()} />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
