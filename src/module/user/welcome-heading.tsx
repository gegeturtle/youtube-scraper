"use client";

import { PageHeading } from "@/component/page-heading";
import { useCurrentUser } from "./user-provider";

export function WelcomeHeading() {
  const { username } = useCurrentUser();
  return <PageHeading title={<>Good morning, {username} <span className="wave">✦</span></>} description="Your daily briefing on the developer tools that matter." eyebrow="UPDATED 12 MIN AGO" action={<button className="outline-button"><span className="icon">↻</span> Refresh digest</button>} />;
}
