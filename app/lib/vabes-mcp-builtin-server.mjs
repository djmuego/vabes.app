/** Local Vabes MCP: scoped project tools over stdio. */
import process from 'node:process';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { readBoardStatus, readProjectTasks, readCycleStatus, parseMcpStatusProjectArg } from './vabes-mcp-board-status.mjs';
import { readKnowledge, searchKnowledge } from './vabes-mcp-knowledge.mjs';
import { writeProjectNote } from './vabes-mcp-actions.mjs';
import { listMcpWorkspaceFiles, readMcpWorkspaceText } from './project-workspace-file-guard.mjs';
import { maskMcpSecrets } from './vabes-mcp-secret-mask.mjs';
import { mcpChatToolDefinitions, createMcpChatHandlers } from './vabes-mcp-chat.mjs';

const chatHandlers = createMcpChatHandlers();

const server = new Server(
  { name: 'vabes-local', version: '1.3.0' },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{
    name: 'vabes_connection_check',
    description: 'Check that the local Vabes MCP stdio connection responds. Read-only; no cycle is started.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_board_status',
    description: 'Read the live Vabes board and optional project status. Never starts cycles or edits files.',
    inputSchema: {
      type: 'object',
      properties: { project: { type: 'string', description: 'Optional project key from the project list.' } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_project_note',
    description: 'Save a short untrusted architect note for an allowed project. Does not create tasks, edit project files, or start cycles. Requires a stable requestId for retry safety.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        text: { type: 'string', minLength: 2, maxLength: 800 },
        requestId: { type: 'string', minLength: 16, maxLength: 64 },
      },
      required: ['project', 'text', 'requestId'], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  }, {
    name: 'vabes_project_tasks',
    description: 'List bounded documented tasks for one allowed project. Read-only; does not assign or launch work.',
    inputSchema: {
      type: 'object',
      properties: { project: { type: 'string', minLength: 1, maxLength: 64 } },
      required: ['project'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_cycle_status',
    description: 'Read the state, model, and last result of one cycle on the board (optional project hint). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        cycle: { type: 'integer', minimum: 1, maximum: 10000 },
      },
      required: ['cycle'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_workspace_list',
    description: 'List visible files in one directory of the explicitly bound and allowed project workspace. Read-only; hidden and secret paths are excluded.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        path: { type: 'string', maxLength: 2048, description: 'Optional relative directory path using forward slashes.' },
      },
      required: ['project'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_workspace_read_text',
    description: 'Read a bounded UTF-8 prefix of one visible file in the explicitly bound and allowed project workspace. Read-only; hidden, secret, and binary paths are excluded.',
    inputSchema: {
      type: 'object',
      properties: {
        project: { type: 'string', minLength: 1, maxLength: 64 },
        path: { type: 'string', minLength: 1, maxLength: 2048, description: 'Relative file path using forward slashes.' },
      },
      required: ['project', 'path'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_search_knowledge',
    description: 'Search the Vabes business, plans, docs and Obsidian Markdown knowledge roots. Read-only and bounded.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', minLength: 2, maxLength: 120 } },
      required: ['query'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, {
    name: 'vabes_read_knowledge',
    description: 'Read one Markdown document found by vabes_search_knowledge. Restricted to Vabes knowledge roots.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'], additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false },
  }, ...mcpChatToolDefinitions()],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'vabes_workspace_list' || request.params.name === 'vabes_workspace_read_text') {
    try {
      const result = request.params.name === 'vabes_workspace_list'
        ? await listMcpWorkspaceFiles(request.params.arguments)
        : await readMcpWorkspaceText(request.params.arguments);
      if ('text' in result) result.text = maskMcpSecrets(result.text);
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      const expected = new Set(['project-not-allowed', 'invalid-path', 'not-found', 'not-a-directory', 'not-a-file', 'text-only', 'workspace-unavailable']);
      const code = expected.has(error?.code) ? error.code : 'workspace-unavailable';
      return { isError: true, content: [{ type: 'text', text: code }] };
    }
  }
  if (request.params.name === 'vabes_search_knowledge' || request.params.name === 'vabes_read_knowledge') {
    try {
      const knowledgeRoot = process.env.VABES_MCP_KNOWLEDGE_ROOT || undefined;
      const options = knowledgeRoot ? { root: knowledgeRoot } : {};
      const result = request.params.name === 'vabes_search_knowledge'
        ? searchKnowledge(request.params.arguments?.query, options)
        : readKnowledge(request.params.arguments?.path, options);
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: String(error?.message || 'Knowledge error').slice(0, 160) }] };
    }
  }
  if (request.params.name === 'vabes_project_note') {
    try {
      const result = await writeProjectNote(request.params.arguments);
      return { content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: String(error?.message || 'MCP note error').slice(0, 160) }] };
    }
  }
  if (request.params.name === 'vabes_project_tasks' || request.params.name === 'vabes_cycle_status') {
    const rawProject = request.params.arguments?.project ?? '';
    const cycle = request.params.arguments?.cycle;
    const project = request.params.name === 'vabes_project_tasks'
      ? parseMcpStatusProjectArg(rawProject)
      : parseMcpStatusProjectArg(rawProject, { optional: true });
    if (request.params.name === 'vabes_project_tasks' && project === null) {
      return { isError: true, content: [{ type: 'text', text: 'Invalid project or cycle' }] };
    }
    if (request.params.name === 'vabes_cycle_status') {
      if (!Number.isInteger(cycle) || cycle < 1 || cycle > 10000) {
        return { isError: true, content: [{ type: 'text', text: 'Invalid project or cycle' }] };
      }
      if (project === null) {
        return { isError: true, content: [{ type: 'text', text: 'Invalid project or cycle' }] };
      }
    }
    try {
      const result = request.params.name === 'vabes_project_tasks'
        ? await readProjectTasks(project)
        : await readCycleStatus(project, cycle);
      return { isError: !!result.error, content: [{ type: 'text', text: JSON.stringify(result) }] };
    } catch {
      return { isError: true, content: [{ type: 'text', text: 'Vabes board is unavailable on localhost' }] };
    }
  }
  if (request.params.name === 'vabes_conversations_list') {
    return chatHandlers.list(request.params.arguments);
  }
  if (request.params.name === 'vabes_chat_read') {
    return chatHandlers.read(request.params.arguments);
  }
  if (request.params.name === 'vabes_chat_post') {
    return chatHandlers.post(request.params.arguments);
  }
  if (request.params.name === 'vabes_board_status') {
    const project = parseMcpStatusProjectArg(request.params.arguments?.project ?? '', { optional: true });
    if (project === null) {
      return { isError: true, content: [{ type: 'text', text: 'Invalid project key' }] };
    }
    try {
      const status = await readBoardStatus(project);
      return { content: [{ type: 'text', text: JSON.stringify(status) }] };
    } catch {
      return { isError: true, content: [{ type: 'text', text: 'Vabes board is unavailable on localhost' }] };
    }
  }
  if (request.params.name !== 'vabes_connection_check') {
    return { isError: true, content: [{ type: 'text', text: 'Unknown tool' }] };
  }
  return {
    content: [{ type: 'text', text: JSON.stringify({ connected: true, transport: 'stdio', readOnly: false, tools: 12 }) }],
  };
});


const parentPid = process.ppid;
process.stderr.write('ENV_CHECK=' + JSON.stringify(process.env.VABES_MCP_ALLOWED_PROJECTS) + '\n');
process.stderr.write(`pid=${process.pid}\n`);
const parentWatch = setInterval(() => {
  try { process.kill(parentPid, 0); }
  catch { process.exit(0); }
}, 500);
parentWatch.unref();

await server.connect(new StdioServerTransport());
