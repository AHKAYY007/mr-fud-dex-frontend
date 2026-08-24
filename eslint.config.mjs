import nextConfig from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  { ignores: [".next/**"] },
  ...nextConfig,
  {
    rules: {
      "no-console": [
        "warn",
        {
          allow: ["error", "info", "warn"],
        },
      ],
      "no-unused-vars": "off",
      "require-await": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          vars: "all",
          args: "after-used",
          ignoreRestSiblings: true,
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-unsafe-call": "off",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "TSAsExpression:not([typeAnnotation.type='TSTypeReference'])",
          message:
            "Don't use 'as' casting. Use type annotations or 'satisfies' instead.",
        },
        {
          selector:
            "FunctionDeclaration[returnType], FunctionExpression[returnType], ArrowFunctionExpression[returnType]",
          message: "Do not add explicit return types to functions.",
        },
        {
          selector:
            "CallExpression[callee.object.name='z'][callee.property.name='any']",
          message: "Avoid z.any(). Use a specific Zod schema instead.",
        },
        {
          selector: "Identifier[name='id'][parent.property.key.name='columns']",
          message:
            "Avoid vague identifier name 'id'. Use a descriptive name like 'userId', 'merchantId', or 'invoiceId'.",
        },
      ],
    },
  },
];

export default eslintConfig;
