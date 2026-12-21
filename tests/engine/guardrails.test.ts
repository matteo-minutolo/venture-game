import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const engineDir = fileURLToPath(new URL('../../src/engine', import.meta.url));
const engineFiles = readdirSync(engineDir, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.ts'))
  .map((f) => join(engineDir, f));

describe('engine guard rails', () => {
  it('finds the engine sources', () => {
    expect(engineFiles.length).toBeGreaterThan(0);
  });

  it('engine has no forbidden globals', () => {
    for (const f of engineFiles) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/Math\.random|Date\.now|new Date\(\)|performance\.|window\.|document\./);
      expect(src, f).not.toMatch(/from ['"].*\/(ui|worker|storage)\//);
    }
  });
});
