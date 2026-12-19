"use client";

import type { ReactNode } from "react";
import { useCurrentUser } from "@/module/user/user-provider";

export function PageHeading({ title, description, eyebrow = "WORKSPACE", action, personalized = false }: { title: ReactNode; description: string; eyebrow?: string; action?: ReactNode; personalized?: boolean }) {
  const user = useCurrentUser();
  const heading = personalized ? <>Good morning, {user.username} <span className="wave">✦</span></> : title;
  return <header className="page-heading"><div><div className="eyebrow"><span className="live-dot" />{eyebrow}</div><h1>{heading}</h1><p>{description}</p></div>{action}</header>;
}
