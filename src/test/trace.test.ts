import { describe, expect, it } from 'vitest';
import { buildTrace, samples } from '../lib/trace';
const end = (code: string) => buildTrace(code).events.at(-1)?.array;
describe('safe deterministic trace engine', () => {
  it('declares numeric arrays including empty and negative values', () => { expect(end('const a = [-2, 0, 1.5];')).toEqual([-2, 0, 1.5]); expect(end('let a = [];')).toEqual([]); });
  it('pushes and pops with LIFO semantics', () => { expect(end(samples.stack)).toEqual([10,20,30,40]); });
  it('writes an existing index', () => { expect(end('const a = [1,2]; a[1] = 9;')).toEqual([1,9]); });
  it('swaps the specified indices', () => { expect(end('const a = [1,2]; [a[0], a[1]] = [a[1], a[0]];')).toEqual([2,1]); });
  it('traverses every index without mutating values', () => { const r = buildTrace('const a = [1,2]; a.forEach((v) => console.log(v));'); expect(r.events.filter(e => e.kind === 'visit').map(e => e.active)).toEqual([[0],[1]]); expect(r.events.at(-1)?.array).toEqual([1,2]); });
  it('supports the documented multiline for traversal', () => { expect(buildTrace('let a = [1,2];\nfor (let i = 0; i < a.length; i++) {\n console.log(a[i]);\n}').events.filter(e => e.kind === 'visit')).toHaveLength(2); });
  it('Bubble Sort emits comparisons and a sorted result', () => { const r = buildTrace(samples.bubble); expect(r.events.at(-1)?.array).toEqual([5,7,12,18,23]); expect(r.events.some(e => e.kind === 'compare')).toBe(true); expect(r.events.some(e => e.kind === 'swap')).toBe(true); });
  it('returns independent deterministic snapshots', () => { const a = buildTrace(samples.array); expect(a).toEqual(buildTrace(samples.array)); expect(a.events[0]?.array).toEqual([12,7,23,5,18]); });
  it('rejects arbitrary code without executing it', () => { expect(buildTrace('const a = [1]; alert("unsafe");').events).toEqual([]); expect(buildTrace('const a = [fetch("https://example.com")];').diagnostics).toHaveLength(1); });
  it('reports out-of-bounds and empty pop', () => { expect(buildTrace('const a = [1];\na[9] = 1;').diagnostics[0]?.line).toBe(2); expect(buildTrace('const a = []; a.pop();').diagnostics[0]?.message).toContain('empty'); });
  it('bounds inputs, numbers, and trace length', () => { expect(buildTrace(`const a = [${Array(25).fill(1).join(',')}];`).diagnostics).toHaveLength(1); expect(buildTrace('const a = [10000];').diagnostics).toHaveLength(1); expect(buildTrace('const a = [0];' + 'a[0] = 1;'.repeat(1002)).diagnostics).toHaveLength(1); });
  it('rejects malformed swaps and multiple declarations', () => { expect(buildTrace('const a = [1,2]; [a[0],a[1]] = [a[0],a[1]];').diagnostics).toHaveLength(1); expect(buildTrace('const a = []; const b = [];').diagnostics).toHaveLength(1); });
});