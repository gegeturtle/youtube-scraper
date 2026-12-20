import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "./actions";
import { getSessionUserId } from "@/module/user/session";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSessionUserId()) redirect("/");
  const { error } = await searchParams;

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <Link className="login-brand" href="/" aria-label="Dev Digest">
          <Image src="/dev-digest-play-bracket-icon.svg" width={36} height={36} alt="" />
          <span>dev<span className="brand-accent">digest</span></span>
        </Link>

        <header className="login-heading">
          <h1 id="login-title">Sign in to Dev Digest</h1>
          <p>Get your developer video briefing.</p>
        </header>

        <form action={loginAction} className="login-form">
          <div className="login-field">
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="username" autoCapitalize="none"
              spellCheck={false} required maxLength={64} />
          </div>
          <div className="login-field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password"
              required maxLength={1024} />
          </div>
          {error && <p className="login-error" role="alert">Invalid username or password.</p>}
          <button type="submit">Sign in</button>
        </form>
      </section>
    </main>
  );
}
