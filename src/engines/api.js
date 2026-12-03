// Runs a stage through the Claude API with server-side web search/fetch.
// Used when ANTHROPIC_API_KEY (or another SDK credential) is configured.
// The per-call spending cap is not enforced here; the pipeline checks the running total between calls.
import Anthropic from '@anthropic-ai/sdk';

export const name = 'api';

const client = new Anthropic();

// $ per million tokens; web search is billed separately per 1k searches.
const PRICES = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};
const SEARCH_PER_1K = 10;

const WEB_TOOLS = [
  { type: 'web_search_20260209', name: 'web_search', max_uses: 12 },
  { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 8 },
];

export async function run({ system, prompt, schema, web, model, effort, onEvent, signal }) {
  model ||= 'claude-opus-5-5';
  const messages = [{ role: 'user', content: prompt }];
  let cost = 0;

  for (let turn = 0; turn < 10; turn++) {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      system,
      messages,
      tools: web ? WEB_TOOLS : undefined,
      thinking: { type: 'adaptive' },
      output_config: { effort: effort || 'high', format: { type: 'json_schema', schema } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    }, { signal });

    stream.on('contentBlock', (block) => {
      if (block.type !== 'server_tool_use') return;
      if (block.name === 'web_search') onEvent?.({ kind: 'search', text: block.input?.query });
      else if (block.name === 'web_fetch') onEvent?.({ kind: 'fetch', text: block.input?.url });
    });

    const message = await stream.finalMessage();
    cost += estimateCost(model, message.usage);

    if (message.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: message.content });
      continue;
    }
    if (message.stop_reason === 'refusal') {
      throw new Error(`refused (${message.stop_details?.category ?? 'unknown'})`);
    }
    if (message.stop_reason === 'max_tokens') throw new Error('output truncated (max_tokens)');

    // Text written between tool calls can precede the structured answer; the answer is the last text block.
    const text = message.content.filter((b) => b.type === 'text').at(-1)?.text ?? '';
    return { data: JSON.parse(text), costUsd: cost };
  }
  throw new Error('too many paused turns');
}

function estimateCost(model, usage) {
  const [inP, outP] = PRICES[model] ?? [0, 0];
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0)
    + 0.1 * (usage.cache_read_input_tokens ?? 0);
  const searches = usage.server_tool_use?.web_search_requests ?? 0;
  return (input * inP + (usage.output_tokens ?? 0) * outP) / 1e6 + (searches * SEARCH_PER_1K) / 1000;
}
