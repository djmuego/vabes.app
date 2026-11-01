# W93 — model connectors and log sources: Chinese and trending models (owner 01.11)

Owner: the connection tools and the logs view must cover our expanded agent base — Kimi, Chinese models and the most talked-about trending models must be in the list, with integration in the interface.

## Scope (interface + connector readiness; no paid calls, no secrets in logs)
Models (checked 2026-11-01: benchlm.ai/best/chinese-models, geotoolbox.ai/blog/best-open-source-llms):
| Model family | Vendor | Typical access paths to support |
|---|---|---|
| Kimi (K3 / K2.7-Code) | Moonshot AI | Kimi CLI if installed; OpenAI-compatible API via OpenCode / Hermes |
| DeepSeek (V4 Pro / V4.1 Flash) | DeepSeek | OpenAI-compatible API via OpenCode / Hermes / Claude Code-compatible endpoint |
| Qwen (3.8 / Qwen Code) | Alibaba | Qwen Code CLI if installed; OpenAI-compatible API |
| GLM (5.3) | Z.ai | Claude Code-compatible endpoint / OpenCode |
| MiniMax (M3) | MiniMax | OpenCode / Hermes |
| Grok | xAI | Grok CLI if installed; API via OpenCode |
| Mistral (Vibe/Devstral) | Mistral | Mistral Vibe CLI if installed |
| Llama | Meta | local (Ollama) via OpenCode |
Plus agents: OpenCode, Hermes Agent, Gemini CLI, Kimi CLI, Qwen Code (CLI detection only).

## Tasks
1. `app/lib/connectors/catalog.mjs`: one catalog entry per agent CLI and per model family: id, display name, vendor, access paths, detection command (`--version`, 5 s timeout), log/session locations to read (read-only, names only — e.g. ~/.local/share/opencode, ~/.hermes/state.db), limit-message patterns (honest: unknown = unknown). Tests.
2. Connector readiness view (P0-03): show every catalog entry with: installed / not installed / signed-in unknown / can stop / limit evidence / history available. Unsupported actions are not shown as buttons. "How to connect" link per entry (official docs URL).
3. Logs view («Логи всех нейросетей»): add sources for OpenCode, Hermes, Kimi CLI, Qwen Code, Gemini CLI when present; masking of keys stays; never copy secrets.
4. Project wizard / add-lane flow: vendor list includes the new agents; model field free text + suggestions from the catalog; a lane for a model goes through its agent (e.g. "OpenCode + DeepSeek").
5. Site copy stays "через ваших агентов" until (2) shows them as verified.
PASS: tests; on the owner machine the readiness view lists all entries with honest states; no secret values anywhere in logs/reports.

## Owner clarification and primary-source correction — 2026-11-01
This is existing W93/G20, not a new feature ID. Additional providers are NOT urgent; no new subscription purchases, installations, authentication or paid provider calls. Existing Cursor model catalog can expose Kimi/GLM/DeepSeek families, but listing does not prove account entitlement, inference success, logs, precise usage or full Vabes control. Only Composer's current working lane is verified. Claude automation pause remains. Gemini owl chat configuration is separate from Gemini CLI readiness. Hermes executable in PATH proves installation only, not a working lane/model.

The earlier exact version examples and secondary-site “checked” line above are historical, not evidence of available models: do not hardcode these IDs as supported. Populate exact selectable model IDs from the installed client's verified model catalog and official provider documentation. Use families as planning labels. Candidate paths: Qwen Code -> Qwen and only officially supported plan/provider models; Kimi Code -> Kimi; OpenCode -> supported DeepSeek/Moonshot/Kimi/Z.ai/GLM/MiniMax/xAI/local provider connectors; Mistral Vibe -> its officially supported model route; local Llama/Qwen/DeepSeek -> suitable Ollama/LM Studio plus verified runner. Gemini CLI/Copilot CLI remain candidate adapters, not completed integrations. Each capability (detect/auth unknown/start/stop/events/history/usage/reset) separately classified with evidence. User-selected exports are supported history paths; missing parsers are explicit unsupported states.

Official sources checked today: https://docs.opencode.ai/docs/providers/ ; https://github.com/QwenLM/qwen-code/blob/main/docs/users/configuration/auth.md ; https://www.kimi.com/code/docs/en/kimi-code-cli/guides/getting-started ; https://github.com/NousResearch/hermes-agent ; https://docs.mistral.ai/ . Avoid free-API/subscription reuse promises without specific verified terms. Existing owner plans and subscriptions stay in place. No executable .env/auth/secrets inspection.