import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/dashboard/actions";
import { Navigation } from "@/features/dashboard/navigation";

export function AppShell({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const brand = <div className="flex items-center gap-3"><span aria-hidden className="grid size-8 place-items-center rounded-md border border-border text-sm font-bold">[P]</span><span className="text-sm font-semibold tracking-[.23em]">PROXI</span></div>;
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      {!signedIn && <header className="border-b border-border bg-card px-4 py-3 sm:px-6">{brand}</header>}
      <div className={`mx-auto max-w-[100rem] ${signedIn ? "lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]" : ""}`}>
        {signedIn && <aside className="flex flex-col gap-4 border-b border-border bg-card p-4 lg:sticky lg:top-0 lg:h-dvh lg:self-start lg:border-r lg:border-b-0">
          <header>{brand}</header>
          <div className="min-h-0 flex-1 lg:overflow-y-auto lg:p-1">
            <p className="mb-2 px-2 text-xs uppercase tracking-widest"><span aria-hidden>:: </span>Owner workspace</p>
            <Navigation />
          </div>
          <footer className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            <span><span aria-hidden>[&gt;] </span>Owner</span>
            <form action={signOut}><Button variant="ghost" size="sm">Sign out</Button></form>
          </footer>
        </aside>}
        <main id="main-content" tabIndex={-1} className="min-w-0 space-y-4 px-4 py-6 sm:px-6 lg:p-8">
          {children}
        </main>
      </div>
    </>
  );
}
