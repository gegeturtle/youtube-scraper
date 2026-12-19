import { NextResponse } from "next/server";
import { destroySession } from "@/module/user/session";

export async function POST(request: Request) {
  await destroySession();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
