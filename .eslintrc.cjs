module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended"
  ],
  ignorePatterns: ["dist", "node_modules", ".next", ".open-next"],
  rules: {
    "@typescript-eslint/no-unused-vars": ["warn", {
      "argsIgnorePattern": "^_",
      "varsIgnorePattern": "^_"
    }],
    "@typescript-eslint/no-explicit-any": "warn",
    "react/no-unescaped-entities": "off"
  },
  overrides: [
    {
      files: ["apps/web/**/*.{ts,tsx,js,jsx}"],
      extends: ["next/core-web-vitals"],
      rules: {
        "react/no-unescaped-entities": "off"
      }
    },
    {
      files: ["**/__tests__/**/*.{ts,tsx}", "**/*.test.{ts,tsx}"],
      rules: {
        "@typescript-eslint/no-explicit-any": "off"
      }
    }
  ]
};

