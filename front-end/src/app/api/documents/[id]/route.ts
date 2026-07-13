import { NextResponse } from "next/server";
import { getAuthHeader } from "@/lib/authCookie";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authHeader = await getAuthHeader();
  if (!authHeader.Authorization) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }
  const { id } = await params;
  const backendResponse = await fetch(
    `${BACKEND_URL}/api/documents/${encodeURIComponent(id)}`,
    { headers: authHeader, cache: "no-store" },
  );
  const data = await backendResponse.text();
  return new NextResponse(data, {
    status: backendResponse.status,
    headers: { "Content-Type": "application/json" },
  });
}
