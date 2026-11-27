---
description: List Vabes conversations, read recent messages, and post a short untrusted summary via MCP tools
allowed-tools: [mcp__vabes__vabes_conversations_list, mcp__vabes__vabes_chat_read, mcp__vabes__vabes_chat_post, Read]
---

# /vabes — conversations through MCP

Use only the **vabes** MCP server (bridge token on the machine; never the board page token).

1. Ask which **project** key to use if the user did not name one (`vabes` is the default allowlist entry).
2. Call `vabes_conversations_list` with that project and show up to ten rows (id, title, busy).
3. If the user named a conversation id (or picked one), call `vabes_chat_read` with `limit` 5 unless they asked for more (max 30).
4. To publish a summary, call `vabes_chat_post` with a fresh `requestId` (16+ chars), `text` ≤ 8000 chars, and explain that the message is **untrusted** and appears with the MCP origin badge in Vabes.
5. If any tool returns board unavailable, say the local Vabes monitor must be running and `VABES_MCP_BRIDGE_TOKEN` must match the server.

Arguments from the user: $ARGUMENTS