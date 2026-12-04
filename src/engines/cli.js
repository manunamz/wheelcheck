// Runs a stage through the local `claude` CLI in headless mode.
// Uses whatever login Claude Code already has — no API key needed.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BIN = process.env.WHEELCHECK_CLAUDE_BIN || 'claude';

export const name = 'cli';

export function run({ system, prompt, schema, web, model, effort, maxUsd, onEvent, signal }) {
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--verbose',
    '--json-schema', JSON.stringify(schema),
    '--append-system-prompt', system,
    '--tools', web ? 'WebSearch,WebFetch' : '',
    '--setting-sources', '',
    '--strict-mcp-config',
    '--no-session-persistence',
  ];
  if (web) args.push('--allowedTools', 'WebSearch', 'WebFetch');
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  if (maxUsd) args.push('--max-budget-usd', maxUsd.toFixed(2));

  // Empty cwd so the agent never picks up a project's CLAUDE.md or files.
  const cwd = mkdtempSync(join(tmpdir(), 'wheelcheck-'));

  return new Promise((resolve, reject) => {
    const child = spawn(BIN, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const kill = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', kill, { once: true });

    let buf = '';
    let stderr = '';
    let result = null;

    child.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.type === 'assistant') {
          for (const block of msg.message?.content ?? []) {
            if (block.type !== 'tool_use') continue;
            if (block.name === 'WebSearch') onEvent?.({ kind: 'search', text: block.input?.query });
            else if (block.name === 'WebFetch') onEvent?.({ kind: 'fetch', text: block.input?.url });
          }
        } else if (msg.type === 'result') {
          result = msg;
        }
      }
    });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => {
      signal?.removeEventListener('abort', kill);
      rmSync(cwd, { recursive: true, force: true });
      if (signal?.aborted) return reject(new Error('cancelled'));
      if (!result) return reject(new Error(`claude exited ${code}: ${stderr.slice(-500) || 'no result'}`));
      if (result.is_error || !result.structured_output) {
        return reject(new Error(`claude: ${result.subtype ?? 'error'} — ${String(result.result ?? '').slice(0, 300)}`));
      }
      resolve({ data: result.structured_output, costUsd: result.total_cost_usd ?? 0 });
    });

    child.stdin.end(prompt);
  });
}
