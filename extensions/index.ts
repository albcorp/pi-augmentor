/**
 * Pi Augmentor — MVP extension.
 *
 * Provides two slash commands that perform an interactive depth-first
 * search of a project directory structure:
 *
 *   /enter  — descend into a directory, reading selected files so the
 *             agent gains the context of that directory.
 *   /leave  — back out of the depth-first search, unwound with /tree.
 *
 * The DFS stack is persisted into the session file as a custom entry
 * ("augmentor-stack"), so it survives session resume. Each stack entry
 * records the session leaf id at the moment of /enter, which is the
 * position /leave unwinds to with /tree. A session_before_tree guard
 * cancels any /tree navigation that would cross above a stack entry,
 * keeping the active branch consistent with the stack.
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import type {
  ExtensionAPI,
  ExtensionCommandContext,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";

/** Custom entry type used to persist the DFS stack in the session file. */
const STACK_ENTRY_TYPE = "augmentor-stack";

/**
 * Marker file that marks a directory as a project. A directory containing
 * this file is enterable with `/enter`; the topmost folder of a managed
 * repository (a forest of projects) intentionally does not contain it.
 */
const METADATA_FILE = "METADATA.yml";

/**
 * Custom instructions for the branch summary generated when `/leave`
 * unwinds with `/tree`. Appended to pi's default summarization prompt
 * (replaceInstructions is not set), so this only frames what to capture:
 * the summary travels up to the parent project's conversation.
 */
const LEAVE_SUMMARY_INSTRUCTIONS = `Summarize this project branch for the parent project conversation: what was achieved, decisions made, blockers and their urgency (urgent vs important), and open questions. Write it so work can resume from the parent level without the details.`;

/**
 * One level of the depth-first search.
 */
interface StackEntry {
  /** Absolute path of the directory entered with `/enter`. */
  dir: string;
  /**
   * Session leaf entry id at the moment of `/enter` — the bookmark that
   * `/leave` unwinds to with `/tree`. Entry ids are stable across
   * compaction (compaction appends summaries, never rewrites entries),
   * so this remains a valid unwind target for the life of the session.
   */
  leafId: string | null;
}

/**
 * The depth-first search stack. The top of the stack is the current
 * context directory. Persisted via `pi.appendEntry` after every mutation.
 */
const dirStack: StackEntry[] = [];

/**
 * Leaf id that a pending `/leave` unwind is navigating to. Whitelisted by
 * the `session_before_tree` guard so the unwind itself is not cancelled.
 */
let pendingUnwind: string | null = null;

/**
 * Returns the directory currently at the top of the DFS stack, i.e. the
 * directory whose files have most recently been read into context.
 *
 * @returns The current context directory, or the process working directory
 *   if `/enter` has never been run.
 */
function currentDir(): string {
  return dirStack.length > 0 ? dirStack[dirStack.length - 1].dir : process.cwd();
}

/**
 * Persists the DFS stack into the session file as a custom entry, so the
 * stack is recovered when the session is resumed.
 *
 * @param pi - Extension API used to append the entry.
 */
function persistStack(pi: ExtensionAPI): void {
  pi.appendEntry(STACK_ENTRY_TYPE, { stack: dirStack });
}

/**
 * Recovers the DFS stack from the session file's custom entries. Called on
 * `session_start`; the latest "augmentor-stack" entry wins. Idempotent:
 * replaces the in-memory stack rather than appending.
 *
 * @param ctx - Extension context providing read access to session entries.
 */
function recoverStack(ctx: ExtensionContext): void {
  const saved = ctx.sessionManager
    .getEntries()
    .filter((e) => e.type === "custom" && e.customType === STACK_ENTRY_TYPE)
    .at(-1);
  const stack = (saved && saved.type === "custom" ? saved.data : undefined) as
    | { stack?: StackEntry[] }
    | undefined;
  if (Array.isArray(stack?.stack)) {
    dirStack.length = 0;
    dirStack.push(...stack.stack);
  }
}

/**
 * Checks whether `targetId` lies within the subtree rooted at the top
 * stack entry's leaf id — i.e. navigating there does not abandon any
 * stack entry's context.
 *
 * @param targetId - Session entry id that `/tree` wants to navigate to.
 * @param ctx - Extension context providing read access to session entries.
 * @returns True if the navigation stays within the current context subtree.
 */
function isWithinTopEntry(targetId: string, ctx: ExtensionContext): boolean {
  const top = dirStack.at(-1);
  if (!top?.leafId) return true;
  let id: string | null = targetId;
  while (id) {
    if (id === top.leafId) return true;
    id = ctx.sessionManager.getEntry(id)?.parentId ?? null;
  }
  return false;
}

/**
 * Returns true if `file` exists.
 *
 * @param file - Absolute path to check.
 */
async function fileExists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * Lists the immediate subdirectories of `dir` that contain a METADATA_FILE,
 * i.e. the sub-projects that `/enter` can descend into. Children of a
 * project are always immediate — no recursive search.
 *
 * @param dir - Directory whose immediate subdirectories are checked.
 * @returns Sorted absolute paths of the marked subdirectories.
 */
async function enterableSubdirs(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const marked = await Promise.all(
    entries
      .filter((e) => e.isDirectory())
      .map(async (e) => {
        const sub = path.join(dir, e.name);
        return (await fileExists(path.join(sub, METADATA_FILE))) ? sub : null;
      }),
  );
  return marked.filter((s): s is string => s !== null).sort((a, b) => a.localeCompare(b));
}

/**
 * Descends one level in the depth-first search.
 *
 * With an empty stack, `dir` is the forest root and need not be marked;
 * otherwise it must be a project (contains METADATA_FILE). Interactively
 * offers the marked subdirectories and pushes the chosen one as
 * `{ dir, leafId }` onto the DFS stack. The leaf id captured here is the
 * unwind target for the matching `/leave`. Cancelling the selection or
 * finding no sub-projects leaves the stack untouched.
 *
 * @param dir - Directory to enter. Defaults to the current context directory.
 * @param ctx - Command context, used for session state, notifications and UI.
 */
async function enter(dir: string | undefined, ctx: ExtensionCommandContext): Promise<void> {
  const target = path.resolve(dir ?? currentDir());
  // With an empty stack, `target` is the forest root of a managed
  // repository, which intentionally has no METADATA_FILE. Once inside a
  // project, the target must be a project directory.
  if (dirStack.length > 0 && !(await fileExists(path.join(target, METADATA_FILE)))) {
    ctx.ui.notify(`${target} has no ${METADATA_FILE} — not a project directory`, "warning");
    return;
  }
  const choices = await enterableSubdirs(target);
  if (choices.length === 0) {
    ctx.ui.notify(`No sub-projects (directories with ${METADATA_FILE}) under ${target}`, "info");
    return;
  }
  const picked = await ctx.ui.select(
    `Enter which sub-project under ${target}?`,
    choices.map((c) => path.relative(target, c)),
  );
  if (!picked) return; // cancelled — stack unchanged
  const chosen = path.join(target, picked);
  dirStack.push({ dir: chosen, leafId: ctx.sessionManager.getLeafId() });
  // TODO: read the chosen project's files into context.
  ctx.ui.notify(`Entered ${chosen} (depth ${dirStack.length})`, "info");
}

/**
 * Backs out one level of the depth-first search.
 *
 * Pops the top of the DFS stack, flags its leaf id as the pending unwind
 * target (whitelisted by the `session_before_tree` guard), and navigates
 * `/tree` back to that entry with a branch summary, so what was
 * achieved in the left project travels up to the parent conversation.
 *
 * @param ctx - Command context, used for session state and notifications.
 */
async function leave(ctx: ExtensionCommandContext): Promise<void> {
  const top = dirStack.at(-1);
  if (!top) {
    ctx.ui.notify("Not inside an /enter — the DFS stack is empty", "warning");
    return;
  }
  dirStack.pop();
  pendingUnwind = top.leafId;
  if (top.leafId) {
    // Unwind with /tree to the bookmark recorded at /enter time. The
    // session_before_tree guard whitelists pendingUnwind, and the summary
    // of this branch is attached to the parent project's conversation.
    const result = await ctx.navigateTree(top.leafId, {
      summarize: true,
      customInstructions: LEAVE_SUMMARY_INSTRUCTIONS,
      label: `left ${top.dir}`,
    });
    if (result.cancelled) {
      ctx.ui.notify(`Unwind to ${top.leafId} was cancelled`, "warning");
    }
  }
  ctx.ui.notify(`Left ${top.dir} (depth ${dirStack.length})`, "info");
}

export default function (pi: ExtensionAPI) {
  /**
   * `/enter [dir]` — descend into `dir` (default: current context directory)
   * and read selected files into context.
   */
  pi.registerCommand("enter", {
    description: "Enter a directory in the depth-first search and read selected files into context",
    handler: async (args, ctx) => {
      await enter(args?.trim() || undefined, ctx);
      persistStack(pi);
    },
  });

  /**
   * `/leave` — back out of the depth-first search, unwinding context with /tree.
   */
  pi.registerCommand("leave", {
    description: "Leave the current directory, unwinding context with /tree",
    handler: async (_args, ctx) => {
      await leave(ctx);
      persistStack(pi);
    },
  });

  // Recover the persisted DFS stack on startup / resume / reload.
  pi.on("session_start", async (_event, ctx) => {
    recoverStack(ctx);
    if (dirStack.length > 0) {
      ctx.ui.notify(`Augmentor: recovered DFS stack of depth ${dirStack.length}`, "info");
    }
  });

  // Guard /tree: allow navigation only within the subtree of the top stack
  // entry, or to the pending unwind target of a /leave. Cancel anything
  // that would cross above a stack entry and invalidate the stack.
  pi.on("session_before_tree", async (event, ctx) => {
    if (pendingUnwind && event.preparation.targetId === pendingUnwind) {
      return; // our own unwind — allowed
    }
    if (dirStack.length === 0) {
      return; // no boundaries to protect
    }
    if (isWithinTopEntry(event.preparation.targetId, ctx)) {
      return; // stays within the current context subtree
    }
    const top = dirStack.at(-1);
    ctx.ui.notify(
      `Augmentor: /tree to ${event.preparation.targetId} would cross the /enter boundary at ${top?.dir} — use /leave first`,
      "warning",
    );
    return { cancel: true };
  });

  // Confirm a pending unwind once the navigation lands on the target leaf.
  pi.on("session_tree", async (event, _ctx) => {
    if (pendingUnwind && event.newLeafId === pendingUnwind) {
      pendingUnwind = null;
    }
  });
}
