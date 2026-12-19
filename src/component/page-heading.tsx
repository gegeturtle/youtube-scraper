"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useCurrentUser } from "@/module/user/user-provider";

function subscribeToLocalTime() {
  return () => {};
}

function getLocalGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export function PageHeading({ title, description, eyebrow = "WORKSPACE", action, personalized = false }: { title: ReactNode; description: string; eyebrow?: string; action?: ReactNode; personalized?: boolean }) {
  const user = useCurrentUser();
  const greeting = useSyncExternalStore(subscribeToLocalTime, getLocalGreeting, () => "Good morning");
  const heading = personalized ? <>{greeting}, {user.username} <span className="wave">✦</span></> : title;
  return <header className="page-heading"><div><div className="eyebrow"><span className="live-dot" />{eyebrow}</div><h1>{heading}</h1><p>{description}</p></div>{action}</header>;
}
