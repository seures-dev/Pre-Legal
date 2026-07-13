import { NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

// Proxies to the FastAPI backend so client components can fetch a template's
// markdown once the chat resolves which document the user wants (PL-6).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const backendResponse = await fetch(
    `${BACKEND_URL}/api/templates/${encodeURIComponent(id)}`,
    { cache: "no-store" },
  );
  const data = await backendResponse.text();
  return new NextResponse(data, {
    status: backendResponse.status,
    headers: { "Content-Type": "application/json" },
  });
}
