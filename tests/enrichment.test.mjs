import test from 'node:test';
import assert from 'node:assert/strict';
import {limitSource,estimateCost} from '../lib/enrichment.ts';

test('short source text remains intact',()=>{assert.deepEqual(limitSource('  A brief article.  '),{text:'A brief article.',truncated:false})});
test('long sources retain beginning, middle, and end within budget',()=>{const content='BEGIN'+('a'.repeat(30000))+'MIDDLE'+('b'.repeat(30000))+'END';const result=limitSource(content,24000);assert.equal(result.truncated,true);assert.ok(result.text.length<=24000);assert.ok(result.text.startsWith('BEGIN'));assert.ok(result.text.includes('MIDDLE'));assert.ok(result.text.endsWith('END'))});
test('price estimate uses token quantities and refuses unknown model rates',()=>{assert.equal(estimateCost('openai/gpt-5-mini',5000,800),0.00285);assert.equal(estimateCost('unknown/model',5000,800),null);assert.equal(estimateCost('openai/gpt-5-mini',undefined,800),null)});
