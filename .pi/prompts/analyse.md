---
description: Phase 1 -- Analyse a specific part of the code against a question
argument-hint: "<SUMMARY-OF-QUESTION> <TARGET-FILES-SYMBOLS> <QUESTION>"
---
ANALYSE phase: $1

# TARGET

$2

# QUESTION

$3

# OPERATIONAL RESTRICTIONS

1. Read-only. DO NOT use the `edit`, `write`, or `ast_grep_replace` tools. DO
   NOT use the `rename`, `rename_file`, `codeAction`, or `executeCommand`
   operations of `lsp_navigation`. DO NOT modify any file.
2. Confine investigation to TARGET. Follow direct callers and callees only
   where QUESTION requires it, and say so when you do.
3. Answer QUESTION directly. If QUESTION cannot be answered from TARGET
   alone, HALT and report which additional files or symbols would help, rather
   than expanding scope unprompted.

# STEPS

1. Use the `read` tool to read each file named in TARGET. For a named symbol,
   use `read_symbol`.
2. If TARGET names a concept rather than a file or symbol, use
   `symbol_search`, then `module_report`, then `read_symbol` to locate the
   relevant code.
3. Use `lens_diagnostics` with `source=lsp` on the TARGET paths. Report any
   existing type or lint findings that bear on QUESTION.
4. To follow callers or callees, first activate `lsp_navigation` with
   `pi_lens_activate_tools`. It becomes available from the next turn, so do
   not call it in the same turn.
5. Respond conversationally. Start with an uppercase level 1 heading: ANSWER.
   Cite files and symbols.
6. If the analysis supports a code change, end with a short section headed
   FINDINGS: the behaviours that must hold, the constraints you discovered,
   and any open questions. Do NOT propose a plan or edits.
7. STOP when the question is answered, or additional TARGET is required.
