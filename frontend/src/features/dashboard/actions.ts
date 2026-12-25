"use server";

import { timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { api, apiMessage, createOwnerSession, localOwnerToken, ownerCookie } from "@/lib/api";
import { fields, identifier, InputError, policyDefinition, text } from "@/lib/validation";

export type ActionState = { message: string; ok: boolean } | null;
export type Operation = "register" | "edit-agent" | "revoke-agent" | "create-session" | "revoke-session" | "review-trust" | "create-policy" | "revise-policy" | "submit-policy" | "approve-policy" | "revoke-policy" | "approve-action" | "reject-action";

export async function signIn(_state: ActionState, data: FormData): Promise<ActionState> {
  const request = await headers();
  const host = request.get("host");
  const origin = request.get("origin");
  const forwardedHost = request.get("x-forwarded-host");
  if (!host || !/^127\.0\.0\.1(?::\d{1,5})?$/.test(host) ||
      (forwardedHost !== null && forwardedHost !== host) ||
      (origin !== `http://${host}` && origin !== `https://${host}`)) {
    return {ok: false, message: "Open the dashboard directly at http://127.0.0.1 to sign in locally."};
  }
  const token = localOwnerToken();
  const code = process.env.PROXI_LOCAL_SIGN_IN_CODE;
  if (!token || !code || !/^[a-f0-9]{64}$/.test(code) || code === token) {
    return {ok: false, message: "Local sign-in requires a backend owner token and a separate 64-character hex sign-in code."};
  }
  const entered = data.get("code");
  if (typeof entered !== "string" || !/^[a-f0-9]{64}$/.test(entered) ||
      !timingSafeEqual(Buffer.from(entered, "hex"), Buffer.from(code, "hex"))) {
    return {ok: false, message: "Local sign-in code was not accepted."};
  }
  try {
    await api("agents", {token});
    (await cookies()).set(ownerCookie, createOwnerSession(token), {
      httpOnly: true, sameSite: "strict", secure: process.env.PROXI_SECURE_COOKIES === "true", path: "/",
    });
  } catch (error) {
    return {ok: false, message: apiMessage(error)};
  }
  redirect("/");
}

export async function signOut() {
  (await cookies()).delete(ownerCookie);
  redirect("/");
}

export async function operate(operation: Operation, id: string, secondary: string, _state: ActionState, data: FormData): Promise<ActionState> {
  try {
    const record = id ? identifier(id) : "";
    const versioned = ["revise-policy", "submit-policy", "approve-policy", "revoke-policy"].includes(operation);
    const version = Number(secondary);
    if (versioned && (!/^\d+$/.test(secondary) || !Number.isSafeInteger(version) || version < 1)) throw new InputError("Invalid policy version.");
    switch (operation) {
      case "register": {
        const {name, type, description} = fields(data);
        await api("agents", {method: "POST", body: {name, type, description}});
        break;
      }
      case "edit-agent": await api(`agents/${record}`, {method: "PATCH", body: fields(data)}); break;
      case "revoke-agent": await api(`agents/${record}/revoke`, {method: "POST"}); break;
      case "create-session": {
        const ttl = text(data, "ttl");
        if (!/^\d+$/.test(ttl) || +ttl < 1 || +ttl > 3600) throw new InputError("Session lifetime must be 1–3,600 seconds.");
        await api(`agents/${record}/sessions`, {method: "POST", body: {ttl_seconds: Number(ttl)}});
        break;
      }
      case "revoke-session": await api(`agents/${record}/sessions/${identifier(secondary)}/revoke`, {method: "POST"}); break;
      case "review-trust": await api(`agents/${record}/trust/review`, {method: "POST"}); break;
      case "create-policy": await api("policies", {method: "POST", body: {agent_id: identifier(text(data, "agent")), proposal_id: identifier(text(data, "proposal"))}}); break;
      case "revise-policy": await api(`policies/${record}/versions`, {method: "POST", body: {base_version: version, definition: policyDefinition(data)}}); break;
      case "submit-policy": await api(`policies/${record}/versions/${version}/submit`, {method: "POST"}); break;
      case "approve-policy": await api(`policies/${record}/versions/${version}/approve`, {method: "POST", body: {approve: true}}); break;
      case "revoke-policy": await api(`policies/${record}/versions/${version}/revoke`, {method: "POST"}); break;
      case "approve-action": await api(`approvals/${record}/approve`, {method: "POST"}); break;
      case "reject-action": await api(`approvals/${record}/reject`, {method: "POST"}); break;
      default: throw new InputError("Unsupported operation.");
    }
  } catch (error) {
    return {ok: false, message: error instanceof InputError ? error.message : apiMessage(error)};
  }
  revalidatePath("/", "layout");
  if (operation === "approve-action" && secondary === "flight") redirect(`/?resumeFlight=${encodeURIComponent(id)}`);
  return {ok: true, message: operation === "approve-action" ? "Approval recorded. No action was executed." : "Change accepted by the backend."};
}
