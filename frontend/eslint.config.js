import eslintPluginAstro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";
import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";
import jsxA11y from "eslint-plugin-jsx-a11y";
import sonarjs from "eslint-plugin-sonarjs";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      ".astro/**",
      "coverage/**",
      "playwright-report/**",
      "src/env.d.ts",
    ],
  },
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
  ...eslintPluginAstro.configs["jsx-a11y-recommended"],
  {
    plugins: {
      import: importPlugin,
      "unused-imports": unusedImports,
      "jsx-a11y": jsxA11y,
      sonarjs,
    },
    rules: {
      "unused-imports/no-unused-imports": "error",
      "import/no-duplicates": "error",
      "sonarjs/cognitive-complexity": ["warn", 15],
    },
  },
  // Limites de complexidade e tamanho, no projeto todo. Referências:
  // complexidade 10 (McCabe, 1976; NIST 500-235); aninhamento 4 e 300 linhas
  // por arquivo (padrões do ESLint). Exceção só com eslint-disable justificado.
  {
    files: ["src/**/*.{ts,tsx,astro}", "scripts/**/*.mjs"],
    ignores: ["**/*.test.ts"],
    rules: {
      complexity: ["error", 10],
      "max-depth": ["error", 4],
      "max-lines": [
        "error",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        { max: 50, skipBlankLines: true, skipComments: true },
      ],
      "max-params": ["error", 4],
    },
  },
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
