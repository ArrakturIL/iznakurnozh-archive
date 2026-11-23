import eslintPluginAstro from 'eslint-plugin-astro';
export default [
  ...eslintPluginAstro.configs.recommended,
  { ignores: ['dist/**', '.astro/**', 'design/mockup-v1/**', 'node_modules/**'] },
];
