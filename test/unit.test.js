import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, RESEARCH, REPORT } from '../src/schemas.js';
import { describeIntake, extraAngles } from '../src/pipeline.js';
import { run as fake } from '../src/engines/fake.js';

// Structured outputs need every object closed and every key required.
function strictErrors(schema, path = '$') {
  const errs = [];
  if (schema.type === 'object') {
    if (schema.additionalProperties !== false) errs.push(`${path}: additionalProperties must be false`);
    const keys = Object.keys(schema.properties);
    if (JSON.stringify([...schema.required].sort()) !== JSON.stringify([...keys].sort())) errs.push(`${path}: required must list every key`);
    for (const k of keys) errs.push(...strictErrors(schema.properties[k], `${path}.${k}`));
  }
  if (schema.type === 'array') errs.push(...strictErrors(schema.items, `${path}[]`));
  return errs;
}

// Just enough of JSON Schema to check what the engines return.
function valid(schema, value) {
  if (schema.enum) return schema.enum.includes(value);
  switch (schema.type) {
    case 'object':
      return value && typeof value === 'object' && schema.required.every((k) => k in value)
        && Object.entries(value).every(([k, v]) => schema.properties[k] && valid(schema.properties[k], v));
    case 'array': return Array.isArray(value) && value.every((v) => valid(schema.items, v));
    case 'integer': return Number.isInteger(value);
    case 'boolean': return typeof value === 'boolean';
    case 'string': return typeof value === 'string';
    default: return false;
  }
}

test('stage schemas are strict', () => {
  for (const [name, schema] of Object.entries({ PLAN, RESEARCH, REPORT })) {
    assert.deepEqual(strictErrors(schema), [], name);
  }
});

test('the fake engine returns schema-valid output for every stage', async () => {
  for (const schema of [PLAN, RESEARCH, REPORT]) {
    const { data } = await fake({ schema, web: schema === RESEARCH });
    assert.ok(valid(schema, data));
  }
});

test('intake reads as plain sentences and skips what was not answered', () => {
  assert.equal(describeIntake({}), '');
  const text = describeIntake({ worth: ['learn', 'enjoy'], hours: 'weekend', money: 'under100', audience: 'self', place: 'Lisbon' });
  assert.match(text, /learn, enjoying the making/);
  assert.match(text, /a weekend, under \$100/);
  assert.match(text, /just themselves/);
  assert.match(text, /Who and where, in their words: Lisbon/);
  assert.doesNotMatch(text, /push aside/);
  assert.doesNotMatch(text, /spend and not get back, in their words/);
});

test('typed intake answers are passed on and outrank the options', () => {
  const text = describeIntake({ hours: 'weekend', spendNote: 'six Saturdays and $250 for parts', worthNote: 'learn Rust properly' });
  assert.match(text, /a weekend\./);
  assert.match(text, /in their words: six Saturdays and \$250 for parts/);
  assert.match(text, /in their words: learn Rust properly/);
  assert.match(text, /go by their words/);
});

const plan = (domain, flags = {}) => ({ domain, flags: { regulated: false, sensitiveData: false, harm: false, ...flags } });

test('extra researchers follow the kind of idea and who it is for', () => {
  const names = (p, intake, max = 2) => extraAngles(p, intake, max).map((a) => a.name);
  assert.deepEqual(names(plan('software'), { audience: 'self' }), []);
  assert.deepEqual(names(plan('physical'), {}), ['Permission and safety']);
  assert.deepEqual(names(plan('software', { sensitiveData: true }), {}), ['Permission and safety']);
  assert.deepEqual(names(plan('institutional'), {}), ['Need and incumbent efforts']);
  assert.deepEqual(names(plan('software'), { audience: 'customers' }), ['Permission and safety', 'Commitment signals']);
  assert.deepEqual(names(plan('software'), { audience: 'customers' }, 1), ['Permission and safety']);
});

test('a private one-off gets a short hazard check, not a compliance survey', () => {
  const [self] = extraAngles(plan('physical'), { audience: 'self' }, 1);
  const [sold] = extraAngles(plan('physical'), { audience: 'customers' }, 1);
  assert.match(self.focus, /short hazard check/);
  assert.match(sold.focus, /for sale/);
});
