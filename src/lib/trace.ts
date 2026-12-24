/** A bounded educational interpreter. Input is matched, never executed. */
export type EventKind = 'declare' | 'push' | 'pop' | 'write' | 'visit' | 'compare' | 'swap' | 'complete';
export interface TraceEvent { kind: EventKind; line: number; array: number[]; active: number[]; message: string }
export interface Diagnostic { line: number; message: string }
export interface TraceResult { events: TraceEvent[]; diagnostics: Diagnostic[]; name: string }
export const samples = {
  array: '// Build an array, one operation at a time\nconst arr = [12, 7, 23, 5, 18];\narr.push(9);\narr[1] = 15;\n[arr[0], arr[3]] = [arr[3], arr[0]];\narr.forEach((value) => console.log(value));\narr.pop();',
  stack: '// A stack: last in, first out\nconst stack = [10, 20, 30];\nstack.push(40);\nstack.push(50);\nstack.pop();\nstack.push(60);\nstack.pop();',
  bubble: '// Supported built-in: Bubble Sort\nconst arr = [12, 7, 23, 5, 18];\nbubbleSort(arr);',
};
const number = '-?\\d+(?:\\.\\d+)?';
const id = '[a-zA-Z_$][\\w$]*';
export function buildTrace(source: string): TraceResult {
  const events: TraceEvent[] = [];
  let data: number[] = [], name = '';
  let remaining = source, consumed = '';
  const line = () => consumed.split('\n').length;
  const fail = (message: string): TraceResult => ({ events: [], diagnostics: [{ line: line(), message }], name });
  if (source.length > 12000) return fail('Code exceeds 12,000 characters. Try a smaller example.');
  const emit = (kind: EventKind, message: string, active: number[] = [], at = line()) => {
    events.push({ kind, line: at, array: [...data], active: [...active], message });
  };
  const validIndex = (value: number) => Number.isInteger(value) && value >= 0 && value < data.length;
  while (remaining.length) {
    const gap = remaining.match(/^(?:\s+|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/);
    if (gap) { consumed += gap[0]; remaining = remaining.slice(gap[0].length); continue; }
    const at = line();
    let match: RegExpMatchArray | null;
    let statement = '';
    if ((match = remaining.match(new RegExp(`^(?:const|let|var)\\s+(${id})\\s*=\\s*\\[([^\\]]*)\\]\\s*;`)))) {
      if (name) return fail('Use one array or stack per program. Reset with a new declaration.');
      const values = (match[2] ?? '').trim();
      if (values && !new RegExp(`^${number}(?:\\s*,\\s*${number})*$`).test(values)) return fail('Array values must be finite numbers, separated by commas.');
      data = values ? values.split(',').map(Number) : [];
      if (data.length > 24 || data.some(v => !Number.isFinite(v) || Math.abs(v) > 9999)) return fail('Use up to 24 numbers between -9999 and 9999.');
      name = match[1] ?? 'arr'; statement = match[0]; emit('declare', `Created ${name} with ${data.length} elements`, [], at);
    } else {
      if (!name) return fail('Start with a numeric array declaration, e.g. const arr = [3, 1, 2];');
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if ((match = remaining.match(new RegExp(`^${escaped}\\.push\\(\\s*(${number})\\s*\\)\\s*;`)))) {
        const value = Number(match[1]);
        if (data.length >= 24 || !Number.isFinite(value) || Math.abs(value) > 9999) return fail('Push requires space in the 24-element limit and a number between -9999 and 9999.');
        data.push(value); statement = match[0]; emit('push', `Pushed ${value} to index ${data.length - 1}`, [data.length - 1], at);
      } else if ((match = remaining.match(new RegExp(`^${escaped}\\.pop\\(\\s*\\)\\s*;`)))) {
        if (!data.length) return fail('Cannot pop an empty array or stack. Push a value first.');
        const value = data.pop(); statement = match[0]; emit('pop', `Popped ${value} from ${name}`, [], at);
      } else if ((match = remaining.match(new RegExp(`^${escaped}\\[\\s*(\\d+)\\s*\\]\\s*=\\s*(${number})\\s*;`)))) {
        const index = Number(match[1]), value = Number(match[2]);
        if (!validIndex(index)) return fail(`Index ${index} is out of bounds (length ${data.length}).`);
        if (!Number.isFinite(value) || Math.abs(value) > 9999) return fail('Values must be between -9999 and 9999.');
        data[index] = value; statement = match[0]; emit('write', `Set ${name}[${index}] to ${value}`, [index], at);
      } else if ((match = remaining.match(new RegExp(`^\\[\\s*${escaped}\\[(\\d+)\\]\\s*,\\s*${escaped}\\[(\\d+)\\]\\s*\\]\\s*=\\s*\\[\\s*${escaped}\\[(\\d+)\\]\\s*,\\s*${escaped}\\[(\\d+)\\]\\s*\\]\\s*;`)))) {
        const a = Number(match[1]), b = Number(match[2]);
        if (Number(match[3]) !== b || Number(match[4]) !== a) return fail('A swap must reverse the same two indices on the right-hand side.');
        if (!validIndex(a) || !validIndex(b)) return fail('Both swap indices must be inside the array.');
        const left = data[a]!, right = data[b]!; data[a] = right; data[b] = left;
        statement = match[0]; emit('swap', `Swapped indices ${a} and ${b}`, [a, b], at);
      } else if ((match = remaining.match(new RegExp(`^${escaped}\\.forEach\\(\\s*\\(\\s*(${id})\\s*\\)\\s*=>\\s*console\\.log\\(\\s*\\1\\s*\\)\\s*\\)\\s*;`)))) {
        statement = match[0]; data.forEach((value, i) => emit('visit', `Visited ${name}[${i}] = ${value}`, [i], at));
      } else if ((match = remaining.match(new RegExp(`^for\\s*\\(\\s*let\\s+(${id})\\s*=\\s*0\\s*;\\s*\\1\\s*<\\s*${escaped}\\.length\\s*;\\s*\\1\\+\\+\\s*\\)\\s*\\{\\s*console\\.log\\(\\s*${escaped}\\[\\s*\\1\\s*\\]\\s*\\)\\s*;\\s*\\}`)))) {
        statement = match[0]; data.forEach((value, i) => emit('visit', `Visited ${name}[${i}] = ${value}`, [i], at));
      } else if ((match = remaining.match(new RegExp(`^bubbleSort\\(\\s*${escaped}\\s*\\)\\s*;`)))) {
        statement = match[0];
        for (let end = data.length - 1; end > 0; end--) {
          let swapped = false;
          for (let i = 0; i < end; i++) {
            emit('compare', `Compare ${data[i]} and ${data[i + 1]}`, [i, i + 1], at);
            if (data[i]! > data[i + 1]!) {
              const left = data[i]!; data[i] = data[i + 1]!; data[i + 1] = left; swapped = true;
              emit('swap', `Swap indices ${i} and ${i + 1}`, [i, i + 1], at);
            }
          }
          if (!swapped) break;
        }
      } else return fail('Unsupported syntax. Use declarations, push, pop, numeric indexed writes, swaps, the documented traversal, or bubbleSort(name);. Every simple statement needs a semicolon.');
    }
    consumed += statement; remaining = remaining.slice(statement.length);
    if (events.length > 1000) return fail('Trace limit reached. Reduce the number of operations.');
  }
  if (!name) return fail('Your editor is empty. Load a sample or declare an array.');
  emit('complete', `Trace complete · ${data.length} elements`, [], Math.max(1, line()));
  return { events, diagnostics: [], name };
}