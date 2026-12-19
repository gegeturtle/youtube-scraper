"use server";

import { redirect } from "next/navigation";
import { authenticateUser } from "@/module/user/service";

export async function loginAction(formData: FormData) {
  const credentials = { username: formData.get("username"), password: formData.get("password") };
  if (!(await authenticateUser(credentials))) redirect("/login?error=invalid");
  redirect("/");
}
