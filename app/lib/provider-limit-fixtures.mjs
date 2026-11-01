/** Offline fixtures for provider-limit classification (no live provider data). */

export const FIXTURE_DIFF_INCIDENT = `
iteration 52724 start
diff --git a/docs/fixtures/provider-limits/claude-api-rate-limit.json b/docs/fixtures/provider-limits/claude-api-rate-limit.json
index 1111111..2222222 100644
--- a/docs/fixtures/provider-limits/claude-api-rate-limit.json
+++ b/docs/fixtures/provider-limits/claude-api-rate-limit.json
@@ -1,2 +1,3 @@
 {
+  "type": "rate_limit_error",
   "message": "Rate limit exceeded; resets at 2026-11-01T12:00:00Z"
 }
iteration 52724 end exit=0 RESULT: IMPLEMENT W1-2
`.trim();
