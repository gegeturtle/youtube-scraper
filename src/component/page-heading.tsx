import type { ReactNode } from "react";

export function PageHeading({ title, description, eyebrow = "WORKSPACE", action }: { title: ReactNode; description: string; eyebrow?: string; action?: ReactNode }) {
  return <section className="page-heading"><div><div className="eyebrow"><span className="live-dot" />{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</section>;
}
