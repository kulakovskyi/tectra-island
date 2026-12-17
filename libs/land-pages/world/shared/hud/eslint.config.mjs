import baseConfig, { angularTemplateA11yWarnings } from '../../../../../eslint.config.mjs';
import nx from '@nx/eslint-plugin';

export default [
  { ignores: ['**/dist', '**/out-tsc'] },
  ...baseConfig,
  ...nx.configs['flat/angular'],
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'land', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'land', style: 'kebab-case' }],
      '@angular-eslint/prefer-on-push-component-change-detection': ['error'],
    },
  },
  ...nx.configs['flat/angular-template'],
  ...angularTemplateA11yWarnings,
];
