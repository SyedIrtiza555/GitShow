import React, { useState } from "react";
import {
  ActionBarPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  type DataMessagePartComponent,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  RefreshCwIcon,
  SparklesIcon,
  SquareIcon,
} from "lucide-react";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { cn } from "@/shared/utils/cn";
import {
  BuffHandoffCard,
  SwarmStageStrip,
  type IBuffHandoffDataPayload,
} from "./BuffHandoffCard";
import { useAssistantUiStore } from "./assistant.store";

const StyledTextPart: TextMessagePartComponent = ({ text }) => {
  return (
    <div className="whitespace-pre-wrap break-words leading-relaxed text-[12.5px] text-[var(--gg-ink)]">
      {text}
    </div>
  );
};

const BuffHandoffDataPart: DataMessagePartComponent = ({ data }) => {
  const payload = data as IBuffHandoffDataPayload | undefined;
  if (!payload?.handoff) return null;
  return <BuffHandoffCard payload={payload} />;
};

function AppUserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end py-1.5">
      <div className="max-w-[88%] rounded-2xl rounded-br-sm border border-[var(--gg-accent-border)] bg-[var(--gg-accent-soft)] px-3.5 py-2 text-[12.5px] text-[var(--gg-ink)]">
        <MessagePrimitive.Parts components={{ Text: StyledTextPart }} />
      </div>
    </MessagePrimitive.Root>
  );
}

function AppAssistantMessage() {
  const [copied, setCopied] = useState(false);

  return (
    <MessagePrimitive.Root className="group flex flex-col gap-1 py-2">
      <div className="rounded-2xl rounded-bl-sm border border-[var(--gg-hairline)] bg-[var(--gg-glass)] px-3.5 py-2.5">
        <MessagePrimitive.Parts
          components={{
            Text: StyledTextPart,
            data: {
              by_name: {
                buff_handoff: BuffHandoffDataPart,
              },
            },
          }}
        />
        <MessagePrimitive.Error>
          <p className="mt-1 text-[11.5px] text-red-500">
            Turn could not complete. Check provider settings or use Local
            Deterministic mode.
          </p>
        </MessagePrimitive.Error>
      </div>

      <ActionBarPrimitive.Root
        autohide="not-last"
        className="flex items-center gap-1 pl-1 text-[var(--gg-ink-muted)]"
      >
        <ActionBarPrimitive.Copy
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-[var(--gg-tile)] hover:text-[var(--gg-ink)] cursor-pointer"
          onClick={() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? (
            <CheckIcon className="h-3 w-3 text-emerald-500" />
          ) : (
            <CopyIcon className="h-3 w-3" />
          )}
          Copy
        </ActionBarPrimitive.Copy>
        <ActionBarPrimitive.Reload className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-[var(--gg-tile)] hover:text-[var(--gg-ink)] cursor-pointer">
          <RefreshCwIcon className="h-3 w-3" />
          Regenerate
        </ActionBarPrimitive.Reload>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

export function AppComposer({
  placeholder = "Ask Buff Analyzer or generate a low-token Swarm Plan…",
}: {
  placeholder?: string;
}) {
  const isRunningTurn = useAssistantUiStore((s) => s.isRunningTurn);

  return (
    <ComposerPrimitive.Root className="flex items-end gap-2 rounded-xl border border-[var(--gg-border)] bg-[var(--gg-canvas)] px-3 py-2 focus-within:ring-2 focus-within:ring-[var(--gg-accent-indicator)]">
      <ComposerPrimitive.Input
        aria-label="Buff Assistant Prompt"
        className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent text-[12.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none"
        placeholder={placeholder}
        rows={1}
      />
      {isRunningTurn ? (
        <ComposerPrimitive.Cancel
          aria-label="Cancel assistant run"
          className="h-7 w-7 shrink-0 rounded-lg bg-red-500/15 text-red-500 hover:bg-red-500/25 flex items-center justify-center cursor-pointer"
        >
          <SquareIcon className="h-3.5 w-3.5" />
        </ComposerPrimitive.Cancel>
      ) : (
        <ComposerPrimitive.Send
          aria-label="Send prompt"
          className="h-7 w-7 shrink-0 rounded-lg bg-[var(--gg-accent-solid)] text-[var(--gg-accent-contrast)] hover:bg-[var(--gg-accent-solid-hover)] disabled:opacity-40 flex items-center justify-center cursor-pointer"
        >
          <ArrowUpIcon className="h-3.5 w-3.5" />
        </ComposerPrimitive.Send>
      )}
    </ComposerPrimitive.Root>
  );
}

export function AppThread() {
  const liveStages = useAssistantUiStore((s) => s.liveStages);
  const isRunningTurn = useAssistantUiStore((s) => s.isRunningTurn);

  return (
    <ThreadPrimitive.Root className="flex flex-1 flex-col min-h-0 overflow-hidden">
      <ThreadPrimitive.Viewport className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        <ThreadPrimitive.Empty>
          <div className="flex flex-col items-center justify-center text-center py-8 px-3 space-y-3">
            <div className="h-10 w-10 rounded-xl bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] flex items-center justify-center">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[13.5px] font-semibold text-[var(--gg-ink)]">
                Buff-Native Deep Analyzer &amp; Swarm Planner
              </h3>
              <p className="text-[11.5px] text-[var(--gg-ink-secondary)]">
                Reads only your active <code className="gg-mono">S##</code>{" "}
                chunk &amp; <code className="gg-mono">lat.md/</code> graph—never
                the whole repo. Produces visual Context-Handoff cards ready for
                any coding agent.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 w-full pt-1">
              {[
                "Generate an 80/20 Buff Swarm Plan for the active repository",
                "Audit active S## chunk for Chesterton's Fence regressions",
                "Build a zero-token universal handoff pack for my next feature",
              ].map((prompt) => (
                <ThreadPrimitive.Suggestion
                  autoSend
                  className="text-left rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-glass)] hover:bg-[var(--gg-tile)] px-3 py-2 text-[11.5px] text-[var(--gg-ink)] transition-colors cursor-pointer"
                  key={prompt}
                  prompt={prompt}
                >
                  {prompt}
                </ThreadPrimitive.Suggestion>
              ))}
            </div>
          </div>
        </ThreadPrimitive.Empty>

        <ThreadPrimitive.Messages
          components={{
            UserMessage: AppUserMessage,
            AssistantMessage: AppAssistantMessage,
          }}
        />

        {isRunningTurn && liveStages.length > 0 && (
          <div className="rounded-xl border border-[var(--gg-accent-border)] bg-[var(--gg-glass)] p-3 space-y-2">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gg-accent-text)]">
              Diversified Swarm Loop Running…
            </div>
            <SwarmStageStrip stages={liveStages} />
          </div>
        )}
      </ThreadPrimitive.Viewport>

      <div className="relative shrink-0 border-t border-[var(--gg-hairline)] bg-[var(--gg-glass)] p-3">
        <ThreadPrimitive.ScrollToBottom className="absolute -top-9 right-4 h-7 w-7 rounded-full border border-[var(--gg-border)] bg-[var(--gg-glass)] text-[var(--gg-ink)] shadow flex items-center justify-center cursor-pointer disabled:hidden">
          <ArrowDownIcon className="h-3.5 w-3.5" />
        </ThreadPrimitive.ScrollToBottom>
        <AppComposer />
      </div>
    </ThreadPrimitive.Root>
  );
}

/**
 * Reusable app-wide assistant-ui primitive trigger that dispatches directly into the root
 * AssistantRuntimeProvider via `useAui()` from any of the 5 use-case workspaces.
 */
export function InlineAssistantTrigger({
  label,
  prompt,
  swarmPlan = true,
  className,
}: {
  label: string;
  prompt: string;
  swarmPlan?: boolean;
  className?: string;
}) {
  const aui = useAui();
  const setAssistantOpen = useWorkspaceUiStore((s) => s.setAssistantOpen);
  const setSwarmPlanEnabled = useAssistantUiStore((s) => s.setSwarmPlanEnabled);

  return (
    <button
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-[var(--gg-accent-border)] bg-[var(--gg-accent-soft)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gg-accent-text)] hover:bg-[var(--gg-accent-soft-hover)] transition-colors cursor-pointer",
        className,
      )}
      onClick={() => {
        setSwarmPlanEnabled(swarmPlan);
        setAssistantOpen(true);
        aui.thread().append({
          role: "user",
          content: [{ type: "text", text: prompt }],
        });
      }}
      type="button"
    >
      <SparklesIcon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
