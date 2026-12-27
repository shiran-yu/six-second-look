import { useEffect, useRef, useState } from "react";
import { Button, Link } from "../ui/index.ts";
import { LONGEST_WAIT_MS, glimpseAddress } from "./fetchPage.ts";

export interface TicketReceiptProps {
  ticket: string;
  openedAt: number | null;
  closesAt: number | null;
}

type CheckState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "answered"; status: number; statusText: string }
  | { kind: "failed" };

function durationWords(openedAt: number | null, closesAt: number | null): string {
  if (openedAt === null || closesAt === null || closesAt <= openedAt) return "";
  const seconds = Math.round((closesAt - openedAt) / 100) / 10;
  if (seconds <= 0) return "";
  return ` after ${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} s (6 s look plus arrival buffer)`;
}

function statusWords(state: CheckState): string {
  if (state.kind === "failed") {
    return "No answer came. Check your connection and try again.";
  }
  if (state.kind !== "answered") return "";
  if (state.status === 410) return "410 Gone. Ticket spent.";
  if (state.status === 200) return "200 OK. Page returned again.";
  const reason = state.statusText.trim();
  return reason === "" ? `HTTP ${state.status}.` : `${state.status} ${reason}.`;
}

/** Live proof that this demo look's one-time image ticket is spent on the server. */
export function TicketReceipt({ ticket, openedAt, closesAt }: TicketReceiptProps) {
  const [state, setState] = useState<CheckState>({ kind: "idle" });
  const request = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );

  const checkAgain = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, LONGEST_WAIT_MS);
    setState({ kind: "checking" });
    try {
      const response = await fetch(glimpseAddress(ticket), {
        cache: "no-store",
        signal: controller.signal,
      });
      await response.body?.cancel();
      if (request.current !== controller) return;
      setState({ kind: "answered", status: response.status, statusText: response.statusText });
    } catch {
      if (request.current !== controller) return;
      if (controller.signal.aborted && !timedOut) return;
      setState({ kind: "failed" });
    } finally {
      clearTimeout(timer);
    }
  };

  const message = statusWords(state);
  const isSpent = state.kind === "answered" && state.status === 410;

  return (
    <aside className="ticket-receipt" aria-label="Server receipt">
      <div className="ticket-receipt__row">
        <p className="ticket-receipt__summary muted">
          Server receipt: page served once, closed by Convex{durationWords(openedAt, closesAt)}.
        </p>
        <Button
          variant="quiet"
          busy={state.kind === "checking"}
          onClick={() => void checkAgain()}
        >
          Try to fetch it again
        </Button>
      </div>
      <div
        className={
          message === ""
            ? "ticket-receipt__result ticket-receipt__result--empty"
            : "ticket-receipt__result cluster"
        }
      >
        <p
          role="status"
          className={
            state.kind === "answered"
              ? isSpent
                ? "ticket-receipt__stamp ticket-receipt__stamp--spent"
                : "ticket-receipt__stamp"
              : "ticket-receipt__note"
          }
        >
          {message}
        </p>
        {state.kind === "answered" && <Link to="/judges">Race 20 at once</Link>}
      </div>
    </aside>
  );
}
