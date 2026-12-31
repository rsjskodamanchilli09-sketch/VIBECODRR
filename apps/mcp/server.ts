import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { decisionCode, disclosure, summary } from '../../packages/shared/review';
import { handoffPrompt, openItems, unpack } from '../../packages/shared/decisions';

export function buildServer(snapshot: string) {
  if (!snapshot.startsWith('VC1-')) throw Error('Choose a version 1 report.');
  const code = decisionCode.parse(snapshot.slice(4)),
    items = unpack(code);
  const mcp = new McpServer({ name: 'vibecodrr-review', version: '3.0.0' });
  function register(name: string, description: string, value: object | string) {
    mcp.registerTool(
      name,
      {
        description,
        inputSchema: z.strictObject({}),
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async () => ({
        content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
      })
    );
  }
  register('vibecodrr_summary', 'Read counts and manual decisions for the selected report.', {
    source: disclosure,
    counts: summary(items),
    decisions: items.map(({ id, title, state }) => ({ id, title, state })),
  });
  register('vibecodrr_next_steps', 'Read manual follow-up items, then pending items.', {
    source: disclosure,
    open: openItems(code).map(({ title, guide, state }) => ({ title, guide, state })),
    skipped: summary(items).skipped,
  });
  register('vibecodrr_handoff', 'Read the selected release discussion checklist.', handoffPrompt(code));
  return mcp;
}
async function main() {
  if (process.argv.length !== 3) throw Error('Missing decision code.');
  await buildServer(process.argv[2]).connect(new StdioServerTransport());
}
main().catch(() => {
  console.error('Cannot start VIBECODRR MCP. Use the configuration in Reports > MCP setup.');
  process.exitCode = 1;
});
