import { NextRequest, NextResponse } from "next/server";
import { getAuthHeader } from "@/lib/authCookie";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function GET() {
  const authHeader = await getAuthHeader();
  if (!authHeader.Authorization) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }
  const backendResponse = await fetch(`${BACKEND_URL}/api/documents`, {
    headers: authHeader,
    cache: "no-store",
  });
  const data = await backendResponse.text();
  return new NextResponse(data, {
    status: backendResponse.status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function POST(request: NextRequest) {
  const authHeader = await getAuthHeader();
  if (!authHeader.Authorization) {
    return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
  }
  const body = await request.text();
  const backendResponse = await fetch(`${BACKEND_URL}/api/documents`, {
    method: "POST",
    headers: { ...authHeader, "Content-Type": "application/json" },
    body,
  });
  const data = await backendResponse.text();
  return new NextResponse(data, {
    status: backendResponse.status,
    headers: { "Content-Type": "application/json" },
  });
}
