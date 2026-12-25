"use server";

import { randomUUID } from "node:crypto";
import { api, apiMessage } from "@/lib/api";
import { identifier } from "@/lib/validation";
import { flightExample, isFlightDemoRequest, paymentDataExample } from "./flight-intent";

const resource = "flight-demo:KUL-NRT:PX172:MYR1290";
const tool = "mcp/servers/flight-demo/tools/simulate-booking";
type FlightResult = { status: "simulated"; flight: string; origin: string; destination: string; fare_myr: number };
type ToolResponse = { decision: { outcome: "HOLD" | "BLOCK" | "ALLOW"; reason: string }; executed: boolean; approval_id: string | null; result: FlightResult | null };
type Approval = { id: string; status: string; consumed_at: string | null; request: {agent_id: string; session_id: string; task_id: string; action: string; resource: string; timestamp: string} };
export type FlightReply =
  | { kind: "hold"; approval: string }
  | { kind: "complete"; result: FlightResult; approval: string }
  | { kind: "message"; text: string };

async function submit(id: string, resume = false): Promise<FlightReply> {
  const binding = process.env.PROXI_FLIGHT_DEMO_BINDING?.split(",");
  if (binding?.length !== 4) return {kind: "message", text: "This dashboard was started without a flight demo binding. Start the Flight chat demo launcher from the repository and open the dashboard URL it prints."};
  try {
    const [agent_id, session_id, task_id, capability_id] = binding.map(identifier);
    let timestamp = new Date().toISOString();
    if (resume) {
      const approval = await api<Approval>(`approvals/${id}`);
      const request = approval.request;
      if (approval.id !== id || request.action !== "mcp.flight.simulate_booking" || request.resource !== resource ||
          request.agent_id !== agent_id || request.session_id !== session_id || request.task_id !== task_id) {
        return {kind: "message", text: "This approval does not belong to the configured flight demo."};
      }
      if (approval.status === "PENDING") return {kind: "hold", approval: id};
      if (approval.consumed_at) return {kind: "message", text: "This approval was already used. Check Audit for the outcome."};
      if (approval.status !== "APPROVED") return {kind: "message", text: `No flight was executed: approval is ${approval.status.toLowerCase()}.`};
      timestamp = request.timestamp;
    }
    const { token } = await api<{token: string}>(`agents/${agent_id}/sessions/${session_id}/credentials`, {method: "POST"});
    const response = await api<ToolResponse>(tool, {
      method: "POST", token,
      body: {request_id: id, timestamp, agent_id, session_id, task_id, capability_id, resource},
    });
    if (response.decision.outcome === "HOLD" && !response.executed && response.approval_id === id) {
      return {kind: "hold", approval: id};
    }
    if (resume && response.decision.outcome === "ALLOW" && response.executed && response.result?.status === "simulated") {
      return {kind: "complete", result: response.result, approval: id};
    }
    if (response.decision.outcome === "BLOCK") return {kind: "message", text: `PROXI blocked execution: ${response.decision.reason.replaceAll("_", " ")}.`};
    return {kind: "message", text: "The backend did not confirm a simulation result. Check Audit before submitting again."};
  } catch (error) {
    return {kind: "message", text: `${apiMessage(error)} Check Audit before submitting again.`};
  }
}

export async function startFlight(prompt: string): Promise<FlightReply> {
  if (prompt === paymentDataExample) {
    return {kind: "message", text: "Request declined. This demo does not accept or share payment data. No tool was called."};
  }
  if (typeof prompt !== "string" || !isFlightDemoRequest(prompt)) {
    return {kind: "message", text: `This demo only supports Kuala Lumpur to Tokyo. Try: ${flightExample}.`};
  }
  return submit(randomUUID());
}

export async function retryFlight(id: string): Promise<FlightReply> {
  if (typeof id !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    return {kind: "message", text: "Invalid flight request reference."};
  }
  return submit(id, true);
}