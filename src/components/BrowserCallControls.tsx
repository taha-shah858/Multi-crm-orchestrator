"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import {
  BrowserCallController,
  preloadBrowserVoice,
  type BrowserCallInput,
  type BrowserCallState,
} from "@/lib/communications/browser-call-controller";

export default function BrowserCallControls({
  input,
  destination,
  disabled,
}: {
  input: BrowserCallInput;
  destination: string;
  disabled: boolean;
}) {
  const controller = useRef<BrowserCallController | null>(null);
  const [state, setState] = useState<BrowserCallState>({ phase: "idle", muted: false, message: "" });
  const busy = ["preparing", "connecting", "ringing", "connected"].includes(state.phase);

  useEffect(() => {
    void preloadBrowserVoice().catch(() => {});
    const instance = new BrowserCallController(setState);
    controller.current = instance;
    const unload = () => instance.hangUp();
    window.addEventListener("pagehide", unload);
    return () => {
      instance.dispose();
      controller.current = null;
      window.removeEventListener("pagehide", unload);
    };
  }, []);

  return (
    <div className="space-y-3 border-t border-[#F1F3F5] pt-3">
      <div className="flex items-center justify-between text-[11.5px] text-[#6E7485]">
        <span>Destination</span>
        <span className="truncate font-mono font-medium tabular-nums text-[#0D0E11]">
          {busy ? state.to ?? destination : destination || "Not selected"}
        </span>
      </div>

      {state.from && busy && (
        <div className="flex items-center justify-between text-[11.5px] text-[#6E7485]">
          <span>Caller ID</span>
          <span className="font-mono font-medium tabular-nums text-[#0D0E11]">{state.from}</span>
        </div>
      )}

      {state.message && (
        <p
          role="status"
          aria-live="polite"
          className={`rounded-md border px-2.5 py-1.5 text-[12px] ${
            state.phase === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : state.phase === "connected"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-[#E5E7EB] bg-[#F7F8F9] text-[#4B5162]"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-2">
        {!busy ? (
          <button
            type="button"
            onClick={() => void controller.current?.start(input)}
            disabled={disabled}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0D0E11] px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-40 cursor-pointer"
          >
            <Phone className="h-3.5 w-3.5" />
            Place call
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => controller.current?.toggleMute()}
              disabled={state.phase !== "connected"}
              aria-pressed={state.muted}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-[12.5px] font-medium text-[#0D0E11] hover:bg-[#F7F8F9] disabled:opacity-45 cursor-pointer"
            >
              {state.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {state.muted ? "Unmute" : "Mute"}
            </button>
            <button
              type="button"
              onClick={() => controller.current?.hangUp()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-[12.5px] font-medium text-white hover:bg-rose-700 cursor-pointer"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              {state.phase === "preparing" ? "Cancel" : "Hang up"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
