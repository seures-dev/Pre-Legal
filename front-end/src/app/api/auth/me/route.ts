import { NextResponse } from "next/server";
import { getAuthHeader } from "@/lib/authCookie";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function GET() {
  const authHeader = await getAuthHeader();
  if (!authHeader.Authorization) {
    return NextResponse.json({ user: null });
  }

  const backendResponse = await fetch(`${BACKEND_URL}/api/auth/me`, {
    headers: authHeader,
    cache: "no-store",
  });
  if (!backendResponse.ok) {
    return NextResponse.json({ user: null });
  }
  const user = await backendResponse.json();
  return NextResponse.json({ user });
}
