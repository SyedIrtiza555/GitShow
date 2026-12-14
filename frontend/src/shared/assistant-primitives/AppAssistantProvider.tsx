import React, { useEffect, useMemo } from "react";
import {
  AssistantRuntimeProvider,
  useAui,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IAssistantChatMessage } from "@/shared/types/harness.types";
import { useAssistantUiStore } from "./assistant.store";
import type { IBuffHandoffDataPayload } from "./BuffHandoffCard";

function extractMessageText(
  content: ReadonlyArray<{ type: string; text?: string }>,
): string {
  return content
    .filter((p) => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text ?? "")
    .join("\n")
    .trim();
}

function DraftPromptDispatcher() {
  const aui = useAui();
  const draft = useWorkspaceUiStore((s) => s.assistantDraftPrompt);
  const clearDraft = useWorkspaceUiStore((s) => s.clearAssistantDraftPrompt);

  useEffect(() => {
    if (!draft) return;
    clearDraft();
    aui.thread().append({
      role: "user",
      content: [{ type: "text", text: draft }],
    });
  }, [draft, clearDraft, aui]);

  return null;
}

export function AppAssistantProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    return harnessClient.onAssistantStage((ev) => {
      useAssistantUiStore.getState().upsertLiveStage(ev);
    });
  }, []);

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async run({ messages, abortSignal }) {
        const wsState = useWorkspaceUiStore.getState();
        const astState = useAssistantUiStore.getState();

        const history: IAssistantChatMessage[] = messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: extractMessageText(
            m.content as ReadonlyArray<{ type: string; text?: string }>,
          ),
        }));
        const latestPrompt =
          [...history].reverse().find((m) => m.role === "user")?.content ?? "";

        const onAbort = () => {
          void harnessClient.cancelAssistantTurn();
        };
        abortSignal.addEventListener("abort", onAbort, { once: true });

        astState.startTurn();
        try {
          const resp = await harnessClient.runAssistantTurn({
            repoPath: wsState.activeRepoPath,
            activeWorkspace: wsState.activeWorkspace,
            activeSpecId: wsState.activeBuffSpecId ?? "",
            attachedSpecPath: wsState.selectedAgentSpecPath ?? "",
            prompt: latestPrompt,
            messages: history,
            swarmPlan: astState.swarmPlanEnabled,
          });
          astState.finishTurn(resp.savingsPercent, resp.contextTokensEst);

          const parts: Array<
            | { type: "text"; text: string }
            | { type: "data"; name: string; data: IBuffHandoffDataPayload }
          > = [{ type: "text", text: resp.reply }];

          if (resp.handoff) {
            parts.push({
              type: "data",
              name: "buff_handoff",
              data: {
                handoff: resp.handoff,
                stages: resp.stages,
                savingsPercent: resp.savingsPercent,
                contextTokensEst: resp.contextTokensEst,
                repoTokensEst: resp.repoTokensEst,
                modelUsed: resp.modelUsed,
                provider: resp.provider,
              },
            });
          }

          return { content: parts };
        } catch (err) {
          astState.finishTurn();
          return {
            content: [
              {
                type: "text",
                text: `**Assistant Error**: ${err instanceof Error ? err.message : String(err)}\n\nTip: Switch to **Local Deterministic (0 Tokens)** or update your API key in **System & Vault** / the Drawer Settings icon.`,
              },
            ],
          };
        } finally {
          abortSignal.removeEventListener("abort", onAbort);
        }
      },
    }),
    [],
  );

  const runtime = useLocalRuntime(adapter);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <DraftPromptDispatcher />
      {children}
    </AssistantRuntimeProvider>
  );
}
