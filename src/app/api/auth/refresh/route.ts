import { NextResponse } from "next/server";
import { refreshSession } from "@/module/user/session";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { cookies } = await import("next/headers");
  const refreshToken = (await cookies()).get("devdigest_refresh")?.value;
  const refreshed = await refreshSession(refreshToken ?? "");
  return refreshed ? new Response(null, { status: 204 }) : NextResponse.json({ error: "unauthorized" }, { status: 401 });
}
