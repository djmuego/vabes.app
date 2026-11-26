import test from 'node:test';
import assert from 'node:assert/strict';
import { mcpSavePatchForControl } from './settings-connections-runtime.mjs';

test('MCP settings changes leave unrelated license and connector fields untouched', () => {
  assert.deepEqual(mcpSavePatchForControl('settingLicenseActive', true), { licenseActive: true });
  assert.deepEqual(mcpSavePatchForControl('settingMcpEnabled', true), { mcp: { enabled: true } });
  assert.deepEqual(mcpSavePatchForControl('settingMcpPrivacy', false), { mcp: { privacy: false } });
  assert.deepEqual(mcpSavePatchForControl('settingMcpPrimary', true), { mcp: { primaryConnector: true } });
  assert.equal(mcpSavePatchForControl('unrelated', true), null);
});
