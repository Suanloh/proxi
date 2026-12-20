"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Overview", "01"], ["/agents", "Agents", "02"], ["/policies", "Policies", "03"],
  ["/approvals", "Approval centre", "04"], ["/monitor", "Security monitor", "05"],
  ["/trust", "Trust & risk", "06"], ["/audit", "Audit logs", "07"],
  ["/integrations", "Integrations", "08"], ["/settings", "Settings", "09"],
];

export function Navigation() {
  const pathname = usePathname();
  return <nav aria-label="Control plane" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
    {links.map(([href, label, number]) => {
      const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`terminal-hover flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm ${active ? "border-primary bg-primary font-medium text-primary-foreground" : "border-transparent"}`}><span aria-hidden className="text-xs">[{number}]</span>{label}</Link>;
    })}
  </nav>;
}
