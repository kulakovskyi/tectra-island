import angular from 'angular-eslint';
import { FlatCompat } from '@eslint/eslintrc';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import js from '@eslint/js';
import nx from '@nx/eslint-plugin';

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
  recommendedConfig: js.configs.recommended,
});

const MODULE_BOUNDARY_CONSTRAINTS = [
  { sourceTag: 'type:app', onlyDependOnLibsWithTags: ['type:shell', 'type:shared', 'type:ui', 'type:util'] },
  { sourceTag: 'type:shell', onlyDependOnLibsWithTags: ['type:shell', 'type:feature', 'type:shared', 'type:ui', 'type:util'] },
  { sourceTag: 'type:feature', onlyDependOnLibsWithTags: ['type:shared', 'type:ui', 'type:util'] },
  { sourceTag: 'type:shared', onlyDependOnLibsWithTags: ['type:shared', 'type:ui', 'type:util'] },
  { sourceTag: 'type:ui', onlyDependOnLibsWithTags: ['type:ui', 'type:util'] },
  { sourceTag: 'type:util', onlyDependOnLibsWithTags: ['type:util'] },
  { sourceTag: 'scope:shared', onlyDependOnLibsWithTags: ['scope:shared'] },
  { sourceTag: 'scope:land', onlyDependOnLibsWithTags: ['scope:land', 'scope:shared'] },
];

export const angularTemplateA11yWarnings = [
  {
    files: ['**/*.html'],
    rules: {
      '@angular-eslint/template/click-events-have-key-events': 'warn',
      '@angular-eslint/template/interactive-supports-focus': 'warn',
      '@angular-eslint/template/elements-content': 'warn',
      '@angular-eslint/template/alt-text': 'warn',
      '@angular-eslint/template/no-autofocus': 'warn',
      '@angular-eslint/template/label-has-associated-control': 'warn',
    },
  },
];

const sharedRules = {
  'no-console': ['warn', { allow: ['warn', 'error'] }],
  '@typescript-eslint/no-unused-vars': ['error'],
  '@nx/enforce-module-boundaries': ['error', { enforceBuildableLibDependency: true, allow: [], depConstraints: MODULE_BOUNDARY_CONSTRAINTS }],
};

export default [
  { ignores: ['**/dist', '**/out-tsc', '**/.angular', '**/.nx', 'scripts/**'] },
  ...nx.configs['flat/base'],
  ...angular.configs.tsRecommended.map((config) => ({ ...config, files: ['**/*.ts'] })),
  { files: ['**/*.ts'], processor: angular.processInlineTemplates },
  ...compat
    .config({ extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended', 'plugin:prettier/recommended'] })
    .map((config) => ({ ...config, files: ['**/*.ts'], rules: { ...config.rules, ...sharedRules } })),
];
