import Link from "next/link";
import { hasOwnerSession } from "@/lib/api";
import { Refresh, SignInForm } from "@/features/dashboard/controls";
import { Overview } from "@/features/dashboard/overview";
import { Panel } from "@/features/dashboard/shared";
import { PageHeading } from "@/features/dashboard/heading";
import { FlightChat } from "@/features/dashboard/flight-chat";

const shortcuts = [
  ["/approvals", "Review pending approvals"],
  ["/agents", "Manage agents and sessions"],
  ["/monitor", "Inspect security events"],
];

export default async function Home() {
  if (!(await hasOwnerSession())) return <div className="mx-auto mt-10 max-w-md space-y-5 sm:mt-20">
    <PageHeading title="Owner sign-in" description="Manage your agents, policies, and security decisions." />
    <Panel title="Connect to PROXI"><SignInForm /></Panel>
  </div>;
  return <>
    <section aria-labelledby="workspace-heading" className="terminal-hero relative grid min-h-[min(42rem,75svh)] place-items-center rounded-xl border border-border px-4 pt-20 pb-10 sm:px-8">
      <Link href="/settings" className="terminal-hover absolute end-4 top-4 rounded-full border border-border bg-background px-3 py-1.5 text-xs"><span aria-hidden>[*] </span>Settings</Link>
      <div className="grid w-full max-w-2xl justify-items-center gap-4 text-center">
        <h1 id="workspace-heading" className="text-2xl font-semibold sm:text-4xl">Where should we start?</h1>
        <FlightChat>
          <ul aria-label="Workspace shortcuts" className="grid w-full max-w-sm justify-self-center gap-2 text-start text-sm">
            {shortcuts.map(([href, label]) => <li key={href}><Link href={href} className="terminal-hover flex items-center gap-3 rounded-full border border-border bg-background px-4 py-2"><span aria-hidden>&gt;</span>{label}</Link></li>)}
          </ul>
        </FlightChat>
      </div>
    </section>
    <section aria-labelledby="overview-heading" className="space-y-4">
      <PageHeading id="overview-heading" level={2} title="Security overview" description="Agent activity, review queue, and integration status." controls={<Refresh />} />
      <Overview />
    </section>
  </>;
}
