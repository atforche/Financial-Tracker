import { defineConfig, globalIgnores } from "eslint/config";
import eslint from "@eslint/js";
import jsdoc from "eslint-plugin-jsdoc";
import _import from "eslint-plugin-import";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import path from "node:path";
import tseslint from "typescript-eslint";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");

/**
 * Returns the import boundary for a project: shared packages cannot import apps, and apps cannot import each other.
 * @param {string} projectDirectory Folder of the project being linted, relative to the repository root.
 * @returns {object[]} Zones for import/no-restricted-paths.
 */
const getBoundaryZones = function (projectDirectory) {
  const [area, name] = projectDirectory.split(path.sep);
  if (area === "shared") {
    return [
      {
        target: projectDirectory,
        from: "apps",
        message: "Shared packages cannot import app code.",
      },
    ];
  }
  return [
    {
      target: path.join("apps", name),
      from: "apps",
      except: [`./${name}`],
      message: "Apps cannot import other apps. Move shared code to shared/",
    },
  ];
};

/**
 * Creates the ESLint configuration shared by every app frontend and package.
 * @param {object} options Settings that differ between projects.
 * @param {string} options.tsconfigRootDir Folder holding the project's tsconfig.json.
 * @param {string[]} [options.ignoreExports] Files whose exports are used by the framework, not by imports.
 * @param {string[]} [options.ignores] Further files to leave unlinted, such as generated code.
 * @returns {import("eslint").Linter.Config[]} The configuration.
 */
const createEslintConfig = function ({
  tsconfigRootDir,
  ignoreExports = [],
  ignores = [],
}) {
  const projectDirectory = path.relative(repositoryRoot, tsconfigRootDir);
  // A package's exports are used by the apps, which no-unused-modules cannot see from inside the package.
  const isPackage = projectDirectory.startsWith(`shared${path.sep}`);
  return defineConfig([
    ...nextVitals,
    ...nextTs,
    {
      languageOptions: {
        globals: {
          ...globals.browser,
        },

        parser: tseslint.parser,
        ecmaVersion: 2020,

        parserOptions: {
          allowAutomaticSingleRunInference: true,
          jsDocParsingMode: "all",
          project: ["./tsconfig.json"],
          tsconfigRootDir,
        },
      },

      settings: {
        react: {
          version: "detect",
        },

        // Shared packages are imported through the @shared path alias, as the repository's own code.
        "import/internal-regex": "^@shared/",

        "import/resolver": {
          typescript: {},
        },
      },

      extends: [
        eslint.configs.all,
        jsdoc.configs["flat/recommended-typescript-error"],
        tseslint.configs.all,
        react.configs.flat.all,
        reactHooks.configs.flat["recommended-latest"],
      ],

      rules: {
        // base eslint rules
        "func-names": "off",
        "id-length": "off",
        "max-lines-per-function": "off",
        "max-statements": "off",
        "new-cap": [
          "error",
          { capIsNewExceptions: ["DELETE", "GET", "POST", "PUT"] },
        ],
        "no-magic-numbers": "off", // handled by typescript-eslint
        "no-ternary": "off",
        "one-var": ["error", "never"],
        "prefer-named-capture-group": "off",
        "sort-keys": ["off"],
        "no-nested-ternary": "off",
        "no-negated-condition": "off",
        "max-lines": "off",
        complexity: "off",
        "no-continue": "off",
        "no-undefined": "off",

        // import rules
        "import/no-deprecated": "error",
        "import/no-empty-named-blocks": "error",
        "import/no-extraneous-dependencies": "error",
        "import/no-mutable-exports": "error",
        "import/no-named-as-default": "error",
        "import/no-named-as-default-member": "error",
        "import/no-unused-modules": isPackage
          ? "off"
          : [
              "error",
              {
                unusedExports: true,
                ignoreExports: [
                  "app/**",
                  "e2e/**",
                  "*.config.*",
                  ...ignoreExports,
                ],
              },
            ],
        "import/no-amd": "error",
        "import/no-commonjs": "error",
        "import/no-import-module-exports": "error",
        "import/no-nodejs-modules": "off",
        "import/unambiguous": "error",
        "import/no-absolute-path": "error",
        "import/no-cycle": "error",
        "import/no-dynamic-require": "error",
        "import/no-relative-packages": "error",
        "import/no-self-import": "error",
        "import/no-useless-path-segments": "error",
        "import/no-webpack-loader-syntax": "error",
        "import/exports-last": "error",
        "import/first": "error",
        "import/group-exports": "error",
        "import/newline-after-import": "error",
        "import/no-anonymous-default-export": "error",
        "import/no-duplicates": "error",
        "import/no-namespace": "error",
        // Looks for a pages directory, which only an app has.
        "@next/next/no-html-link-for-pages": isPackage ? "off" : "error",
        "import/no-restricted-paths": [
          "error",
          {
            basePath: repositoryRoot,
            zones: getBoundaryZones(projectDirectory),
          },
        ],

        // jsdoc rules
        "jsdoc/check-indentation": "error",
        "jsdoc/check-line-alignment": "error",
        "jsdoc/check-param-names": ["error", { checkDestructured: false }],
        "jsdoc/check-syntax": "error",
        "jsdoc/check-template-names": "error",
        "jsdoc/informative-docs": "error",
        "jsdoc/lines-before-block": "error",
        "jsdoc/no-bad-blocks": "off",
        "jsdoc/no-blank-block-descriptions": "error",
        "jsdoc/no-blank-blocks": "error",
        "jsdoc/require-asterisk-prefix": "error",
        "jsdoc/require-description": "error",
        "jsdoc/require-description-complete-sentence": "error",
        "jsdoc/require-hyphen-before-param-description": "error",
        "jsdoc/require-jsdoc": [
          "error",
          {
            require: {
              ClassDeclaration: true,
              MethodDefinition: true,
            },
            contexts: [
              "Program > TSInterfaceDeclaration",
              "Program > TSTypeAliasDeclaration",
              "Program > TSEnumDeclaration",
              "Program > VariableDeclaration > VariableDeclarator > FunctionExpression",
              "Program > ExportNamedDeclaration > TSInterfaceDeclaration",
              "Program > ExportNamedDeclaration > TSTypeAliasDeclaration",
              "Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression",
            ],
            checkGetters: true,
            checkSetters: true,
            enableFixer: false,
          },
        ],
        "jsdoc/multiline-blocks": ["error", { noSingleLineBlocks: true }],
        "jsdoc/require-param": "off",
        "jsdoc/require-returns": "off",
        "jsdoc/ts-method-signature-style": "error",

        "no-restricted-syntax": [
          "error",
          {
            selector:
              "Program > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression, Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
            message:
              "Define top-level functions with `const name = function (...)`.",
          },
        ],

        // react rules
        "react/forbid-component-props": "off", // temporary
        "react/function-component-definition": [
          "error",
          {
            namedComponents: "function-expression",
            unnamedComponents: "function-expression",
          },
        ],
        "react/jsx-curly-newline": "off",
        "react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
        "react/jsx-indent": "off",
        "react/jsx-indent-props": "off",
        "react/jsx-max-depth": "off",
        "react/jsx-max-props-per-line": "off",
        "react/jsx-newline": "off",
        "react/jsx-no-bind": "off",
        "react/jsx-no-literals": "off",
        "react/jsx-one-expression-per-line": "off",
        "react/jsx-props-no-spreading": "off",
        "react/jsx-sort-props": "off",
        "react/no-multi-comp": "off",
        "react/react-in-jsx-scope": "off",
        "react/require-default-props": "off",
        "react/no-array-index-key": "off",
        "react/no-unstable-nested-components": "off",
        "react/destructuring-assignment": "off",

        // react-hooks rules
        "react-hooks/set-state-in-effect": "off",

        // typescript-eslint rules
        "@typescript-eslint/no-magic-numbers": "off",
        "@typescript-eslint/naming-convention": [
          "error",
          {
            selector: "default",
            format: ["strictCamelCase"],
            leadingUnderscore: "allow",
            trailingUnderscore: "allow",
          },
          {
            selector: "import",
            format: ["strictCamelCase", "StrictPascalCase"],
          },
          {
            selector: "variable",
            format: ["strictCamelCase", "UPPER_CASE", "StrictPascalCase"],
            leadingUnderscore: "allow",
            trailingUnderscore: "allow",
          },
          {
            selector: ["typeLike"],
            format: ["StrictPascalCase"],
          },
          {
            selector: ["typeParameter"],
            format: ["PascalCase"],
          },
          {
            selector: ["enumMember"],
            format: ["StrictPascalCase"],
          },
          {
            selector: "objectLiteralProperty",
            format: null,
          },
          {
            selector: "classProperty",
            modifiers: ["public"],
            format: ["StrictPascalCase"],
          },
        ],
        "@typescript-eslint/prefer-readonly-parameter-types": "off",
        "@typescript-eslint/no-unnecessary-type-parameters": "off",
        "@typescript-eslint/consistent-return": "off",
        "@typescript-eslint/max-params": "off",
      },
    },
    globalIgnores([
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "**/eslint.config.mjs",
      ...ignores,
    ]),
  ]);
};

export default createEslintConfig;
