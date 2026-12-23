/**
 * Pi Augmentor — MVP extension.
 *
 * Provides two slash commands that perform an interactive depth-first
 * search of a project directory structure:
 *
 *   /enter  — descend into a directory, reading selected files so the
 *             agent gains the context of that directory.
 *   /leave  — back out of the depth-first search, unwound with /tree.
 */

import * as path from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

/**
 * The depth-first search stack. Each entry is the absolute path of a
 * directory entered with `/enter`. The top of the stack is the current
 * context directory.
 */
const dirStack: string[] = [];

/**
 * Returns the directory currently at the top of the DFS stack, i.e. the
 * directory whose files have most recently been read into context.
 *
 * @returns The current context directory, or the process working directory
 *   if `/enter` has never been run.
 */
function currentDir(): string {
  return dirStack.length > 0 ? dirStack[dirStack.length - 1] : process.cwd();
}

/**
 * Descends one level in the depth-first search.
 *
 * Pushes `dir` onto the DFS stack and (in the full implementation) opens an
 * interactive selection of the directory's files, reading the chosen files so
 * the agent is supplied with the context of the directory.
 *
 * @param dir - Directory to enter. Defaults to the current context directory.
 * @param ctx - Command context, used for notifications and UI.
 */
async function enter(dir: string | undefined, ctx: ExtensionCommandContext): Promise<void> {
  const target = path.resolve(dir ?? currentDir());
  dirStack.push(target);
  // TODO: interactive SelectList of target's entries; read chosen files into context.
  ctx.ui.notify(`Entered ${target} (depth ${dirStack.length})`, "info");
}

/**
 * Backs out one level of the depth-first search.
 *
 * Pops the top of the DFS stack and (in the full implementation) runs `/tree`
 * to unwind the context of the directory being left.
 *
 * @param ctx - Command context, used for notifications and UI.
 */
async function leave(ctx: ExtensionCommandContext): Promise<void> {
  if (dirStack.length === 0) {
    ctx.ui.notify("Not inside an /enter — the DFS stack is empty", "warning");
    return;
  }
  const left = dirStack.pop();
  // TODO: run /tree to unwind the context of `left`.
  ctx.ui.notify(`Left ${left} (depth ${dirStack.length})`, "info");
}

export default function (pi: ExtensionAPI) {
  /**
   * `/enter [dir]` — descend into `dir` (default: current context directory)
   * and read selected files into the agent's context.
   */
  pi.registerCommand("enter", {
    description: "Enter a directory in the depth-first search and read selected files into context",
    handler: async (args, ctx) => {
      await enter(args?.trim() || undefined, ctx);
    },
  });

  /**
   * `/leave` — back out of the depth-first search, unwinding context with /tree.
   */
  pi.registerCommand("leave", {
    description: "Leave the current directory, unwinding context with /tree",
    handler: async (_args, ctx) => {
      await leave(ctx);
    },
  });
}
