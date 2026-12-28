/**
 * Directory-scoped default provider/model/thinking level.
 *
 * `Code/{host}/mise.toml` files can export `PI_DEFAULT_PROVIDER` and
 * `PI_DEFAULT_MODEL` (and optionally `PI_DEFAULT_THINKING`) so every repo
 * under a given git host defaults to a specific model, regardless of the
 * machine's global `~/.pi/agent/settings.json` profile seed (see AGENTS.md).
 * mise scopes those env vars by directory the same way it scopes tool
 * versions and PATH, so this extension only has to read them — it doesn't do
 * any directory matching itself.
 *
 * `PI_MODEL_REMAP` redirects a model a non-interactive run (`-p`, which is how
 * the subagent extension starts every child) was asked for: an ordered,
 * comma-separated list of `glob=provider/id` rules, first match wins, `*` the
 * only wildcard, matched against the resolved `provider/id`. It exists because
 * an agent template's `model:` pin beats the session's model, so without it a
 * subagent bills to the pinned provider whatever tree it was dispatched from.
 * Interactive runs are never remapped, and the thinking level the run started
 * with (the pin's `:level` suffix) is kept.
 *
 * Applies on a fresh process start and on `/new` (`session_start` with
 * `reason: "startup"` or `"new"`; a `/new` session otherwise falls back to the
 * machine's seeded default): an explicit `--provider`/`--model` flag (or
 * `--thinking`, for the level) on the invocation always wins, and a resumed or
 * forked session keeps whatever it already recorded instead of being reset
 * every time `session_start` fires.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export type RemapRule = { pattern: RegExp; target: string };

/** Parse `glob=provider/id,glob=provider/id`; malformed entries are skipped. */
export function parseRemap(spec: string | undefined): RemapRule[] {
  const rules: RemapRule[] = [];
  for (const entry of (spec ?? "").split(",")) {
    const eq = entry.lastIndexOf("=");
    if (eq < 1) continue;
    const glob = entry.slice(0, eq).trim();
    const target = entry.slice(eq + 1).trim();
    if (!glob || !target.includes("/")) continue;
    const source = glob
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    rules.push({ pattern: new RegExp(`^${source}$`), target });
  }
  return rules;
}

/** Target `provider/id` for the first rule matching `current`, if any. */
export function remapTarget(current: string, rules: RemapRule[]): string | undefined {
  return rules.find((rule) => rule.pattern.test(current))?.target;
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (event, ctx) => {
    if (event.reason !== "startup" && event.reason !== "new") return;

    const provider = process.env.PI_DEFAULT_PROVIDER;
    const model = process.env.PI_DEFAULT_MODEL;
    const thinking = process.env.PI_DEFAULT_THINKING;

    if (
      provider &&
      model &&
      !process.argv.includes("--provider") &&
      !process.argv.includes("--model")
    ) {
      if (!(ctx.model?.provider === provider && ctx.model?.id === model)) {
        const target = ctx.modelRegistry.find(provider, model);
        if (!target) {
          ctx.ui.notify(
            `PI_DEFAULT_MODEL ${provider}/${model} not found in model registry`,
            "error",
          );
        } else if (!(await pi.setModel(target))) {
          ctx.ui.notify(`No auth configured for ${provider}/${model}`, "error");
        }
      }
    }

    // Independent of the model block: a tree may pin only the level. Runs after
    // setModel so pi clamps it to the new model's capabilities.
    // `--model` also skips it: a pin like `provider/id:medium` already chose a level.
    if (thinking && !process.argv.includes("--thinking") && !process.argv.includes("--model")) {
      if (THINKING_LEVELS.includes(thinking as ThinkingLevel)) {
        pi.setThinkingLevel(thinking as ThinkingLevel);
      } else {
        ctx.ui.notify(
          `PI_DEFAULT_THINKING ${thinking} is not one of ${THINKING_LEVELS.join(", ")}`,
          "error",
        );
      }
    }
    // Last, so it sees the model the flags and defaults above settled on.
    const interactive = !process.argv.some((a) => a === "-p" || a === "--print");
    const rules = parseRemap(process.env.PI_MODEL_REMAP);
    if (!interactive && rules.length > 0 && ctx.model) {
      const current = `${ctx.model.provider}/${ctx.model.id}`;
      const to = remapTarget(current, rules);
      if (to && to !== current) {
        const [toProvider, ...rest] = to.split("/");
        const target = ctx.modelRegistry.find(toProvider, rest.join("/"));
        if (!target) {
          ctx.ui.notify(`PI_MODEL_REMAP target ${to} not found in model registry`, "error");
        } else {
          const level = pi.getThinkingLevel();
          if (!(await pi.setModel(target))) {
            ctx.ui.notify(`No auth configured for ${to}`, "error");
          } else {
            pi.setThinkingLevel(level);
          }
        }
      }
    }
  });
}
