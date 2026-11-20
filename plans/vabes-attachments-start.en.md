# Claude Code start here — Vabes chat attachments

Manual diagnosis, 2026-11-19. Read [BOARD](../BOARD.md) and [owner test notes](<../.business/Обзор Vabes по разделам — 19.11.2026.md>). The owner verified that selecting a screenshot can leave a text label in chat without a preview, that clicking it does not open the image, and that Ctrl+V does not attach it. A prior response did not prove the model received the image. Reproduce those separately.

Use concise English for agent coordination and technical handoffs. Write shared human-facing documentation and the owner's summary in Russian.

Trace the normal composer and the existing image transport (`app/chat-capture-*.js` and `app/lib/chat-image-*.mjs`). Identify where the file becomes a string, where a structured attachment is already supported, how it is rendered from history, and which provider capability is actually implemented. Include a text-file control, error behavior for size and unsupported type, and a reload after send. Run a local fixture without starting a provider or using a real user screenshot.

Deliver a short source trace, root cause per failure, expected diff and focused test plan including plain-text paste, PNG from clipboard and file selection, thumbnails, full-size open, persistence in the right chat, and honest unsupported-route messaging. A valid image must reach a supported provider as image data when invoked later. Do not add a second attachment pipeline. This first diagnosis uses read-only inspection. `app/index.html`, existing files and live Vabes are not edited. Do not take the voice/UI claim; hand the exact integration seam to its owner.
