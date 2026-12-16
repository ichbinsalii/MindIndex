import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = join(root, 'src');

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* sourceFiles(path);
    } else if (/\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      yield path;
    }
  }
}

test('the retired signal tone is absent from production UI and palette declarations', () => {
  const violations = [];
  for (const path of sourceFiles(source)) {
    const text = readFileSync(path, 'utf8');
    const name = relative(root, path);
    // Reaction-time stimuli and statistical signal detection are unrelated to UI tones.
    const checks = [
      /\b(?:color|colors|palette|lightColors|darkColors)\s*(?:\.\s*signal(?:Soft)?\b|\[\s*['"]signal(?:Soft)?['"]\s*\])/,
      /\btone\s*(?:=|:)\s*(?:\{\s*)?['"]signal(?:Soft)?['"]/,
      /\btone\s*=\s*\{[^}]*['"]signal(?:Soft)?['"][^}]*\}/,
    ];
    if (name.startsWith('src/design-system/') || name.endsWith('.tsx')) {
      checks.push(/['"]signal(?:Soft)?['"]/, /^\s*signal(?:Soft)?\s*:/m);
    }
    if (checks.some((pattern) => pattern.test(text))) violations.push(name);
  }
  assert.deepEqual(violations, []);
});

test('native backgrounds and splash canvases follow the runtime palettes', () => {
  const tokens = readFileSync(join(source, 'design-system/tokens/color.ts'), 'utf8');

  function background(scheme) {
    const declaration = tokens.match(
      new RegExp(`export const ${scheme}Colors\\s*=\\s*\\{([\\s\\S]*?)\\}\\s*as const`),
    );
    assert.ok(declaration, `Missing ${scheme} palette`);
    const bg = declaration[1].match(/^\s*bg:\s*['"](#[0-9a-fA-F]{6})['"]/m);
    assert.ok(bg, `Missing ${scheme} background`);
    return bg[1].toUpperCase();
  }

  const { expo } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
  const plugin = expo.plugins.find((item) => Array.isArray(item) && item[0] === 'expo-splash-screen');
  assert.ok(plugin, 'Missing splash plugin');
  const light = background('light');
  const dark = background('dark');
  assert.equal(expo.backgroundColor.toUpperCase(), light);
  assert.equal(expo.android.adaptiveIcon.backgroundColor.toUpperCase(), light);
  assert.equal(plugin[1].backgroundColor.toUpperCase(), light);
  assert.equal(plugin[1].dark.backgroundColor.toUpperCase(), dark);
});
