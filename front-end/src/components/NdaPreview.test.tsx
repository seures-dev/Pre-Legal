import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { NdaPreview } from "./NdaPreview";

describe("NdaPreview", () => {
  it("renders a markdown heading as an HTML heading", () => {
    render(<NdaPreview markdown="# Mutual Non-Disclosure Agreement" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Mutual Non-Disclosure Agreement" }),
    ).toBeInTheDocument();
  });

  it("renders a markdown table with GFM support", () => {
    render(
      <NdaPreview
        markdown={"| | Party 1 |\n|---|---|\n| Company | Acme |\n"}
      />,
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
  });

  it("renders already-substituted variable text as plain content", () => {
    render(<NdaPreview markdown="Governing Law: Delaware" />);
    expect(screen.getByText("Governing Law: Delaware")).toBeInTheDocument();
  });

  it("renders bracketed placeholders for unfilled fields as visible text", () => {
    render(<NdaPreview markdown="Governing Law: [Governing Law]" />);
    expect(screen.getByText("Governing Law: [Governing Law]")).toBeInTheDocument();
  });

  it("forwards the ref to the underlying container element", () => {
    const ref = createRef<HTMLDivElement>();
    render(<NdaPreview ref={ref} markdown="content" />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current).toHaveAttribute("data-testid", "nda-preview");
  });
});
