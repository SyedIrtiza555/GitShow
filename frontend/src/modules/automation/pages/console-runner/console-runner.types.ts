import type {
  IRepoScript,
  IRepoSnapshot,
  IScriptOutputEvent,
} from "@/shared/types/git.types";
import type { IAnsiSpan } from "../../utils/ansiParser";

export type { IRepoScript, IRepoSnapshot, IScriptOutputEvent };

export interface IAnsiSpanGroup {
  href?: string;
  spans: IAnsiSpan[];
}
