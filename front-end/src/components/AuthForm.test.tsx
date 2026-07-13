import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthForm } from "./AuthForm";

const routerPush = vi.fn();
const routerRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
}));

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: /sign in|create account/i }));
}

describe("AuthForm signup mode", () => {
  it("posts to /api/auth/signup and redirects to /generator on success", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ token: "abc", user: { id: 1, email: "jane@example.com" } }),
    );
    render(<AuthForm mode="signup" />);

    await fillAndSubmit("jane@example.com", "correct horse battery staple");

    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/signup",
      expect.objectContaining({ method: "POST" }),
    );
    expect(routerPush).toHaveBeenCalledWith("/generator");
  });

  it("shows the server's error message on failure without redirecting", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ detail: "An account with this email already exists" }, false, 409),
    );
    render(<AuthForm mode="signup" />);

    await fillAndSubmit("jane@example.com", "correct horse battery staple");

    expect(
      await screen.findByText("An account with this email already exists"),
    ).toBeInTheDocument();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("links to the login page", () => {
    render(<AuthForm mode="signup" />);
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
  });
});

describe("AuthForm login mode", () => {
  it("posts to /api/auth/login and redirects to /generator on success", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ token: "abc", user: { id: 1, email: "jane@example.com" } }),
    );
    render(<AuthForm mode="login" />);

    await fillAndSubmit("jane@example.com", "correct horse battery staple");

    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ method: "POST" }),
    );
    expect(routerPush).toHaveBeenCalledWith("/generator");
  });

  it("shows an error for invalid credentials", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse({ detail: "Invalid email or password" }, false, 401),
    );
    render(<AuthForm mode="login" />);

    await fillAndSubmit("jane@example.com", "wrong-password");

    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
  });

  it("links to the signup page", () => {
    render(<AuthForm mode="login" />);
    expect(screen.getByRole("link", { name: /create an account/i })).toHaveAttribute(
      "href",
      "/signup",
    );
  });

  it("shows a network error when the request itself fails", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("network down"));
    render(<AuthForm mode="login" />);

    await fillAndSubmit("jane@example.com", "correct horse battery staple");

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't reach the server/i);
  });
});
