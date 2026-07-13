import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/authCookie";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";
const SEVEN_DAYS = 60 * 60 * 24 * 7;

export async function POST(request: NextRequest) {
  const body = await request.text();
  const backendResponse = await fetch(`${BACKEND_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const data = await backendResponse.json();
  const response = NextResponse.json(data, { status: backendResponse.status });
  if (backendResponse.ok && data.token) {
    response.cookies.set(AUTH_COOKIE, data.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SEVEN_DAYS,
    });
  }
  return response;
}
