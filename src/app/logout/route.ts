import { NextResponse } from "next/server";
import { destroySession } from "@/module/user/session";
import { isSameOriginRequest } from "@/module/user/request-origin";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
  await destroySession();
  return new NextResponse(null, { status: 303, headers: { Location: "/login", "Cache-Control": "no-store" } });
}
