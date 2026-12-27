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
 * Applies once, on a fresh process start (`session_start` with
 * `reason: "startup"`): an explicit `--provider`/`--model` flag (or
 * `--thinking`, for the level) on the invocation always wins, and a resumed,
 * forked, or `/new` session keeps whatever it already recorded instead of
 * being reset every time `session_start` fires.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (event, ctx) => {
    if (event.reason !== "startup") return;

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
    if (thinking && !process.argv.includes("--thinking")) {
      if (THINKING_LEVELS.includes(thinking as ThinkingLevel)) {
        pi.setThinkingLevel(thinking as ThinkingLevel);
      } else {
        ctx.ui.notify(
          `PI_DEFAULT_THINKING ${thinking} is not one of ${THINKING_LEVELS.join(", ")}`,
          "error",
        );
      }
    }
  });
}
