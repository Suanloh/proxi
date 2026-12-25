"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/dashboard/actions";
import { Navigation } from "@/features/dashboard/navigation";

export function AppShell({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const toggleLabel = expanded ? "Collapse sidebar" : "Expand sidebar";
  const mark = <span aria-hidden className="shrink-0 text-2xl leading-none font-bold">{signedIn && !expanded ? "|<|" : "|>|"}</span>;
  const brand = <div className="flex items-center gap-3">{mark}<span className="text-sm font-semibold">PROXI</span></div>;
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      {!signedIn && <header className="border-b border-border bg-card px-4 py-3 sm:px-6">{brand}</header>}
      <div className={`mx-auto max-w-[100rem] ${signedIn ? `lg:grid ${expanded ? "lg:grid-cols-[13rem_minmax(0,1fr)]" : "lg:grid-cols-[7.5rem_minmax(0,1fr)]"}` : ""}`}>
        {signedIn && <aside className={`relative z-10 flex flex-wrap items-center gap-1 border-b border-border bg-card p-2 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:flex-nowrap lg:self-start lg:border-r lg:border-b-0 ${expanded ? "lg:items-stretch lg:overflow-y-auto" : ""}`}>
          <header className="shrink-0">
            <Button type="button" aria-label={`PROXI: ${toggleLabel}`} aria-expanded={expanded} aria-controls="control-plane-nav"
              title={toggleLabel} variant="ghost" size="sm"
              className="terminal-hover h-9 justify-start gap-1 border border-transparent px-1"
              onClick={() => setExpanded((open) => !open)}>
              {mark}<span className="text-sm font-semibold">PROXI</span>
            </Button>
          </header>
          <Navigation expanded={expanded} />
          <form action={signOut} className="ms-auto lg:ms-0 lg:mt-auto">
            <Button aria-label="Sign out" variant="ghost" className={`terminal-hover relative h-9 border border-transparent ${expanded ? "lg:w-full lg:justify-start" : "terminal-tool w-9 px-0"}`}>
              <span aria-hidden>[&gt;]</span><span aria-hidden className={expanded ? undefined : "terminal-tooltip"}>Sign out</span>
            </Button>
          </form>
        </aside>}
        <main id="main-content" tabIndex={-1} className="min-w-0 space-y-4 px-4 py-6 sm:px-6 lg:p-8">
          {children}
        </main>
      </div>
    </>
  );
}
