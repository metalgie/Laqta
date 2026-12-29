// What this file is for: the rules that catch likely mistakes in the window's code.
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// Ways to turn text into parts of the page.
const rawHtml = `/^(${[
  "dangerouslySetInnerHTML",
  "innerHTML",
  "outerHTML",
  "insertAdjacentHTML",
  "createContextualFragment",
  "setHTMLUnsafe",
  "parseHTMLUnsafe",
  "parseFromString",
  "srcDoc",
  "srcdoc",
].join("|")})$/`;

export default defineConfig([
  globalIgnores(["dist/", "src-tauri/", "tmp/"]),
  {
    files: ["src/**/*.{ts,tsx}", "*.config.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      reactHooks.configs.flat.recommended,
    ],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // Raw HTML could turn the text of a note into part of the page, so its names are banned.
      "no-restricted-syntax": [
        "error",
        {
          // The name itself, in quotes, or in backticks.
          selector: `:matches(JSXIdentifier, Identifier)[name=${rawHtml}], Literal[value=${rawHtml}], TemplateElement[value.raw=${rawHtml}]`,
          message: "Never insert raw HTML; render text instead.",
        },
      ],
    },
  },
]);
