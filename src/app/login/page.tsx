import { redirect } from "next/navigation";
import Link from "next/link";
import { loginAction } from "./actions";
import { getSessionUserId } from "@/lib/session";

export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSessionUserId()) redirect("/");
  const params = await searchParams;
  return <main className="login-page"><div className="login-card"><Link className="brand login-brand" href="/"><span className="brand-mark">▶</span><span>dev<span className="brand-accent">digest</span></span></Link><h1>Sign in to Dev Digest</h1><p>Get your developer video briefing.</p><form action={loginAction} className="login-form"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required maxLength={64} /><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />{params.error && <p className="login-error" role="alert">Invalid username or password.</p>}<button type="submit">Sign in</button></form></div></main>;
}
