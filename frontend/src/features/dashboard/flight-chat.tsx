"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { retryFlight, startFlight, type FlightReply } from "./flight-actions";
import { flightExample, paymentDataExample } from "./flight-intent";

const demoCases = [
  ["Unsupported route", "Buy a flight ticket from Kuala Lumpur to Paris"],
  ["Share payment data", paymentDataExample],
  ["Owner rejection", flightExample],
] as const;

type Turn = { id: number; prompt: string; reply: FlightReply | null };
const reviewTranscriptKey = "proxi:flight-review-transcript";

export function FlightChat({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [reviewError, setReviewError] = useState("");
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const transcript = useRef<HTMLOListElement>(null);
  const latest = turns.at(-1);
  const held = latest?.reply?.kind === "hold";

  useEffect(() => {
    const url = new URL(window.location.href);
    const approved = url.searchParams.get("resumeFlight");
    if (approved !== null) {
      url.searchParams.delete("resumeFlight");
      window.history.replaceState(null, "", url);
    }
    try {
      const saved = sessionStorage.getItem(reviewTranscriptKey);
      if (saved) {
        sessionStorage.removeItem(reviewTranscriptKey);
        const history: Turn[] = JSON.parse(saved);
        const turn = history.at(-1);
        setTurns(history);
        if (turn?.reply?.kind === "hold" && turn.reply.approval === approved) {
          startTransition(async () => updateReply(turn.id, await retryFlight(approved)));
          return;
        }
      }
      if (approved !== null) setReviewError("Approval was recorded, but the matching flight conversation could not be restored. The simulation was not resumed.");
    } catch {
      setReviewError("Could not restore the flight conversation. The simulation was not resumed.");
    }
  }, []);

  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns, pending]);

  function updateReply(id: number, reply: FlightReply) {
    setTurns((history) => history.map((turn) => turn.id === id ? {...turn, reply} : turn));
  }

  return <div className="grid w-full gap-4 text-start">
    <p className="text-center text-sm text-muted-foreground">Flight booking demo · No real booking or charge</p>
    {reviewError && <p role="alert" className="text-sm text-destructive">{reviewError}</p>}
    <div role="group" aria-label="Demo cases" className="flex flex-wrap gap-2">
      {demoCases.map(([label, example]) => <Button key={label} type="button" variant="outline" size="sm" disabled={pending || held}
        onClick={() => { setPrompt(example); input.current?.focus(); }}>{label}</Button>)}
    </div>
    {latest && <ol ref={transcript} role="log" aria-label="Flight conversation" tabIndex={0}
      className="grid max-h-[min(28rem,50svh)] gap-3 overflow-y-auto rounded-lg border border-border bg-background p-3 text-sm sm:p-4">
      {turns.map((turn) => {
        const reply = turn.reply;
        return <li key={turn.id} className="grid min-w-0 gap-2">
          <p className="max-w-[90%] justify-self-end wrap-break-word rounded-lg bg-muted px-3 py-2"><strong>You:</strong> {turn.prompt}</p>
          <div className="grid max-w-[95%] justify-self-start gap-2 rounded-lg border border-border px-3 py-2">
            <strong>PROXI</strong>
            {reply?.kind === "message" && <p>{reply.text}</p>}
            {reply?.kind === "hold" && <>
              <p><strong>Awaiting owner approval</strong> · Demo flight PX 172, Kuala Lumpur (KUL) to Tokyo (NRT), MYR 1,290.</p>
              <p>No action executed. Review this exact request in the Approval Centre.</p>
              <div className="flex flex-wrap items-center gap-3">
                <Link href={`/approvals/${reply.approval}`} className="underline underline-offset-4" onNavigate={(event) => {
                  event.preventDefault();
                  if (pending) return;
                  try {
                    sessionStorage.setItem(reviewTranscriptKey, JSON.stringify(turns));
                  } catch {
                    setReviewError("Could not save the flight conversation. Open the request from the Approval Centre in another tab, then resume here.");
                    return;
                  }
                  router.push(`/approvals/${reply.approval}?returnTo=flight`);
                }}>Open approval</Link>
                <Button size="sm" type="button" disabled={pending} onClick={() => startTransition(async () => {
                  updateReply(turn.id, await retryFlight(reply.approval));
                })}>Resume after review</Button>
              </div>
            </>}
            {reply?.kind === "complete" && <>
              <p><strong>Simulation completed</strong> · {reply.result.flight} · {reply.result.origin} to {reply.result.destination} · MYR {reply.result.fare_myr.toLocaleString("en-MY")}</p>
              <p>No ticket issued and no payment made.</p>
              <Link href={`/approvals/${reply.approval}`} className="underline underline-offset-4">View reviewed request</Link>
            </>}
            {pending && turn.id === latest.id && <p role="status">Checking with PROXI…</p>}
          </div>
        </li>;
      })}
    </ol>}
    <form className="terminal-composer flex flex-col gap-2 rounded-lg border border-border bg-background p-2 sm:flex-row" onSubmit={(event) => {
      event.preventDefault();
      if (pending || !prompt.trim() || held) return;
      const turn = {id: turns.length, prompt: prompt.trim(), reply: null};
      setTurns((history) => [...history, turn]);
      setPrompt("");
      input.current?.focus();
      startTransition(async () => updateReply(turn.id, await startFlight(turn.prompt)));
    }}>
      <input ref={input} aria-label="Ask PROXI" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={160}
        autoComplete="off" placeholder="Ask PROXI" className="min-w-0 flex-1 rounded px-3 py-2 text-sm" />
      <Button type="submit" disabled={pending || !prompt.trim() || held}>Send</Button>
    </form>
    {!latest && children}
  </div>;
}