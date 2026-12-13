// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  globalIgnores(["dist/*", ".expo/*", "android/*", "ios/*"]),
  expoConfig,
  {
    rules: {
      // Both are React Compiler rules. This app doesn't use the compiler, and
      // `react-hooks/refs` flags the standard `useRef(new Animated.Value()).current`
      // pattern on every animated screen. Kept visible as warnings for new code.
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    // jest.mock factories must use require().
    files: ["__tests__/**"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
]);
