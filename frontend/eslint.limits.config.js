// Limites de complexidade e tamanho. Valem só para o código alterado no PR
// (scripts/check-limits.mjs escolhe os arquivos). Referências:
// - complexidade 10: recomendação de McCabe (1976) e do NIST 500-235
// - aninhamento 4, arquivo 300: padrões do ESLint
import base from "./eslint.config.js";

export default [
  ...base,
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
      // só avisam: o tamanho em linhas mede volume, não qualidade
      "max-lines-per-function": [
        "warn",
        { max: 50, skipBlankLines: true, skipComments: true },
      ],
      "max-params": ["warn", 4],
    },
  },
];
