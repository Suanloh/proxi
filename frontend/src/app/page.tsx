import { cookies } from "next/headers";
import Link from "next/link";
import { ownerCookie } from "@/lib/api";
import { Refresh, SignInForm } from "@/features/dashboard/controls";
import { Overview } from "@/features/dashboard/overview";
import { Panel } from "@/features/dashboard/shared";
import { PageHeading } from "@/features/dashboard/heading";

const shortcuts = [
  ["/approvals", "Review pending approvals"],
  ["/agents", "Manage agents and sessions"],
  ["/monitor", "Inspect security events"],
];

export default async function Home() {
  if (!(await cookies()).has(ownerCookie)) return <div className="mx-auto mt-10 max-w-md space-y-5 sm:mt-20">
    <PageHeading title="Owner sign-in" description="Manage your agents, policies, and security decisions." />
    <Panel title="Connect to PROXI"><SignInForm /></Panel>
  </div>;
  return <>
    <section aria-labelledby="workspace-heading" className="terminal-hero relative grid min-h-[min(42rem,75svh)] place-items-center rounded-xl border border-border px-4 pt-20 pb-10 sm:px-8">
      <Link href="/settings" className="terminal-hover absolute end-4 top-4 rounded-full border border-border bg-[var(--terminal-black)] px-3 py-1.5 text-xs"><span aria-hidden>[+] </span>Settings</Link>
      <div className="grid w-full max-w-2xl justify-items-center gap-4 text-center">
        <h1 id="workspace-heading" className="text-2xl font-semibold sm:text-4xl">Where should we start?</h1>
        <p className="text-sm">Composer preview only. Choose a shortcut to open a PROXI tool.</p>
        <div aria-hidden="true" className="terminal-composer mt-2 w-full rounded-full">
          <div className="flex min-h-14 items-center gap-2 rounded-full border-[1.5px] border-[var(--terminal-white)] bg-[var(--terminal-black)] px-3 text-start text-xs sm:gap-3 sm:text-sm">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border">+</span>
            <span className="min-w-0 flex-1"><span className="terminal-cursor me-2">█</span>Ask PROXI</span>
            <span className="hidden rounded-full border border-border px-2 py-1 sm:inline">Model v</span>
            <span className="hidden sm:inline">[mic]</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--terminal-white)] text-lg text-[var(--terminal-black)]">&uarr;</span>
          </div>
        </div>
        <div aria-hidden="true" className="flex gap-1 rounded-full border border-border bg-[var(--terminal-black)] p-1 text-xs">
          <span className="rounded-full bg-[var(--terminal-white)] px-3 py-1.5 text-[var(--terminal-black)]">Chat</span>
          <span className="px-3 py-1.5">Task</span>
        </div>
        <ul aria-label="Workspace shortcuts" className="grid w-full max-w-sm gap-2 text-start text-sm">
          {shortcuts.map(([href, label]) => <li key={href}><Link href={href} className="terminal-hover flex items-center gap-3 rounded-full border border-border bg-[var(--terminal-black)] px-4 py-2"><span aria-hidden>&gt;</span>{label}</Link></li>)}
        </ul>
      </div>
    </section>
    <section aria-labelledby="overview-heading" className="space-y-4">
      <PageHeading id="overview-heading" level={2} title="Security overview" description="Agent activity, review queue, and integration status." controls={<Refresh />} />
      <Overview />
    </section>
  </>;
}
