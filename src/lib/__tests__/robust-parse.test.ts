import { describe, it, expect } from 'vitest';
import { robustJSONParse } from '@/lib/robust-parse';

describe('robustJSONParse', () => {
  it('parses valid JSON strings', () => {
    expect(robustJSONParse('{"a":1,"b":"ok"}')).toEqual({ a: 1, b: 'ok' });
  });

  it('returns objects as-is and empty object for falsy strings', () => {
    const obj = { ready: true };
    expect(robustJSONParse(obj as unknown as string)).toBe(obj);
    expect(robustJSONParse('')).toEqual({});
  });

  it('strips markdown code fences and trailing commas', () => {
    const raw = '```json\n{"items": [1, 2,], "ok": true,}\n```';
    expect(robustJSONParse(raw)).toEqual({ items: [1, 2], ok: true });
  });

  it('extracts JSON object from surrounding LLM prose', () => {
    const raw = 'Here is the result:\n{ title: "Test", count: 3 }\nDone.';
    expect(robustJSONParse(raw)).toEqual({ title: 'Test', count: 3 });
  });
});
