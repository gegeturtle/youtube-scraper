"use server";

import { redirect } from "next/navigation";
import { authenticate } from "@/lib/auth";

export async function loginAction(formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password || username.length > 64 || password.length > 1024) {
    redirect("/login?error=invalid");
  }
  if (!(await authenticate(username, password))) redirect("/login?error=invalid");
  redirect("/");
}
