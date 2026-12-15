import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The text keys are typed from a list made from texts.json (scripts/i18n/text-keys.mjs), so a misspelt key still fails
// the type check; this keeps that list in step with texts.json when it was edited without a build.
describe('the typed list of text keys', () => {
  it('matches texts.json', () => {
    const script = fileURLToPath(new URL('../../../../scripts/i18n/text-keys.mjs', import.meta.url));
    expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
