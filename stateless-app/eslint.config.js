import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['dist/']),
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      // 型の情報を使うルールのために、tsconfig.json を読ませる
      parserOptions: { projectService: true },
    },
  },
  {
    // k6 のスクリプトは k6 の中で動く。__ENV は k6 が用意する変数
    files: ['k6/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { __ENV: 'readonly' } },
  },
)
