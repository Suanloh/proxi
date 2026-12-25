"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Overview", "[#]"], ["/agents", "Agents", "[@]"], ["/policies", "Policies", "[=]"],
  ["/approvals", "Approval centre", "[?]"], ["/monitor", "Security monitor", "[!]"],
  ["/trust", "Trust & risk", "[~]"], ["/audit", "Audit logs", "[::]"],
  ["/integrations", "Integrations", "[+]>"], ["/settings", "Settings", "[*]"],
];

export function Navigation({ expanded }: { expanded: boolean }) {
  const pathname = usePathname();
  return <nav id="control-plane-nav" aria-label="Control plane" className={`min-w-0 gap-1 ${expanded ? "grid w-full grid-cols-2 lg:grid-cols-1" : "flex flex-wrap lg:flex-col"}`}>
    {links.map(([href, label, glyph]) => {
      const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
      return <Link key={href} href={href} aria-label={label} aria-current={active ? "page" : undefined} className={`terminal-hover relative grid min-h-9 rounded-md border text-xs ${expanded ? "grid-cols-[2rem_minmax(0,1fr)] items-center gap-1 pe-1" : "terminal-tool w-9 place-items-center"} ${active ? "border-primary bg-primary font-medium text-primary-foreground" : "border-transparent"}`}>
        <span aria-hidden className="text-center">{glyph}</span><span aria-hidden className={expanded ? undefined : "terminal-tooltip"}>{label}</span>
      </Link>;
    })}
  </nav>;
}
