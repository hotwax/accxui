# ESLint Rules Documentation

This guide provides an overview of the ESLint rules configured for this project, along with examples for each rule.

## Table of Contents
1. [Vue Rules](#vue-rules)
2. [Stylistic Rules](#stylistic-rules)
3. [ESLint Core Rules](#eslint-core-rules)
4. [TypeScript Rules](#typescript-eslint-rules)
5. [Import Rules](#import-rules)
6. [Project Specific Rules](#project-specific-rules)

---

## Vue Rules <a name="vue-rules"></a>

### `vue/no-deprecated-slot-attribute`
- **Configuration**: `"off"`
- **Description**: Disallows the use of the deprecated `slot` attribute.
- **Why it's off**: Ionic uses the `slot` attribute for positioning (e.g., `slot="start"`), so this rule is disabled to allow its usage.

**Correct:**
```html
<ion-button slot="start">Click me</ion-button>
```

---

### Native Ionic typography

Use Ionic labels for primary text, `ion-note` or a paragraph inside `ion-label` for supporting text, and Ionic's semantic `color` prop for status. Use layout CSS for spacing and positioning.

The shared PR check `ionic-ui/native-typography` rejects new or changed font declarations, foreground colors (including Ionic `--color`), line height, text spacing and text decoration. It checks CSS, SCSS, Vue style blocks, inline styles and statically identifiable Vue style bindings. Existing declarations can be removed. An unrelated layout edit does not require rewriting existing typography.

The same check flags visible `<text>` inside a Vue SVG with a literal or bound `viewBox` and a potentially resizable viewport. Keep axis and legend text in HTML or in an outer SVG without a viewBox. The plot geometry can still scale. An SVG with fixed numeric or pixel width and height and no inline style is allowed, as are SVG titles and descriptions. The check does not resolve external stylesheets, JavaScript-created SVGs or runtime transforms. Check rendered text at desktop and phone widths for those cases.

Run `pnpm lint:typography apps/inventory origin/main` at the framework root to compare an app with a branch. With no arguments, the command checks uncommitted changes to shared components and styles. Add `--staged` to check only the Git index.

### Modal layout and presentation

The [AccxUI UI conventions skill](../.agents/skills/accxui-ui-conventions/SKILL.md#modals-popovers-alerts) defines the modal frame. Run `pnpm lint:modals 'apps/<app>/src/**/*.vue'` from the framework root to audit an app.

- `modal/layout` checks controller modal components and inline Ionic dialogs for a header, a titled toolbar, an accessible icon-only Close button at the start, and scrollable content. Save, Apply and Confirm actions belong in a fixed bottom-end FAB. Native date pickers supply their own controls. The rule recognizes submit buttons and common action labels or handler names.
- `modal/ownership` reports inline dialogs without a picker trigger or a matching Ionic datetime button. These are warnings in the full audit. Reviewing the caller establishes whether it should own the dialog.
- The shared app PR workflow rejects layout errors in changed Vue templates and fails if a template adds to its count of inline ownership warnings. Both app ESLint presets surface layout warnings during development. Apps that build with zero warnings enforce layout on their entire source tree.

---

### `vue/multi-word-component-names`
- **Configuration**: `"off"`
- **Description**: Requires component names to be always multi-word.
- **Why it's off**: Some components in this project may use single-word names for simplicity or compatibility reasons.

**Incorrect:**
```javascript
// If this rule were 'error'
export default {
  name: 'Login' // Should be 'AppLogin'
}
```

**Correct:**
```javascript
export default {
  name: 'Login'
}
```

---

### `vue/html-indent`
- **Configuration**: `["error", 2]`
- **Description**: Enforces a consistent indentation of 2 spaces in `<template>`.

**Incorrect:**
```html
<template>
    <div>
      <p>Indented with 4 spaces</p>
    </div>
</template>
```

**Correct:**
```html
<template>
  <div>
    <p>Indented with 2 spaces</p>
  </div>
</template>
```

---

### `vue/max-attributes-per-line`
- **Configuration**: `["warn", { "singleline": 10, "multiline": 1 }]`
- **Description**: Enforces a maximum number of attributes per line in `<template>`. 

**Incorrect:**
```html
<!-- Multiline with multiple attributes on one line -->
<img 
  src="..." alt="..." 
  title="..."
/>
```

**Correct:**
```html
<!-- Single line up to 10 attributes -->
<img src="..." alt="..." title="..." />

<!-- Multiline with 1 attribute per line -->
<img
  src="..."
  alt="..."
  title="..."
/>
```

---

### `vue/html-closing-bracket-newline`
- **Configuration**: `["error", { "singleline": "never", "multiline": "always" }]`
- **Description**: Requires a line break before the closing bracket of a tag in multi-line elements, but disallows it for single-line elements.

**Incorrect:**
```html
<!-- Single line with newline -->
<div
></div>

<!-- Multiline without newline -->
<div
  class="my-class"
  id="my-id"></div>
```

**Correct:**
```html
<!-- Single line -->
<div></div>

<!-- Multiline -->
<div
  class="my-class"
  id="my-id"
></div>
```

### `vue/html-quotes`
- **Configuration**: `["error", "double"]`
- **Description**: Enforces double quotes in HTML attributes in `<template>`.

**Incorrect:**
```html
<div class='my-class'></div>
```

**Correct:**
```html
<div class="my-class"></div>
```

---

### Single-select lists

Use an `ion-list` with one `ion-radio-group`. Put an `ion-radio` with a distinct value inside each `ion-item`, including the “All” option. A picker that asks for confirmation keeps its selection local until Apply. Closing it preserves the previous filter.

`ionic-list/single-select-radio` is an error in the shared and app ESLint configurations and in the reusable pull request check. It detects native and hand-built radios, radio options outside the list structure, checkboxes driven by a scalar equality, and repeated rows that choose or return one value. It does not assign selection semantics to every clickable row. Navigation, action menus and multi-select lists have different behavior. A review must still check intent that is hidden inside an imported function or custom component.

## Stylistic Rules <a name="stylistic-rules"></a>

### `@stylistic/quotes`
- **Configuration**: `["error", "double"]`
- **Description**: Enforces the use of double quotes. Single quotes are not allowed even if the string contains double quotes (e.g., `"He said 'Hello'"` is valid, `'He said "Hello"'` is not).

**Incorrect:**
```javascript
const message = 'Hello World';
const quote = 'He said "Hello"';
```

**Correct:**
```javascript
const message = "Hello World";
const quote = "He said 'Hello'";
```

---

### `@stylistic/indent`
- **Configuration**: `["error", 2]`
- **Description**: Enforces a consistent indentation of 2 spaces.

**Incorrect:**
```javascript
function foo() {
    console.log("Too much indent");
}
```

**Correct:**
```javascript
function foo() {
  console.log("2 space indent");
}
```

---

### `@stylistic/brace-style`
- **Configuration**: `["error", "1tbs", { "allowSingleLine": true }]`
- **Description**: Enforces the "one true brace style" where the opening brace of a block is placed on the same line as its corresponding statement or declaration.

**Incorrect:**
```javascript
if (foo)
{
  bar();
}
```

**Correct:**
```javascript
if (foo) {
  bar();
}

// Single line is allowed
if (foo) { bar(); }
```

---

### `@stylistic/comma-style`
- **Configuration**: `["error", "last"]`
- **Description**: Enforces that commas are placed at the end of the line.

**Incorrect:**
```javascript
const obj = {
  a: 1
  , b: 2
};
```

**Correct:**
```javascript
const obj = {
  a: 1,
  b: 2
};
```

---

### `@stylistic/object-curly-spacing`
- **Configuration**: `["error", "always"]`
- **Description**: Enforces consistent spacing inside of curly braces.

**Incorrect:**
```javascript
const obj = {foo: "bar"};
```

**Correct:**
```javascript
const obj = { foo: "bar" };
```

---

### `@stylistic/array-bracket-spacing`
- **Configuration**: `["error", "never"]`
- **Description**: Disallows spaces inside of array brackets.

**Incorrect:**
```javascript
const arr = [ 1, 2 ];
```

**Correct:**
```javascript
const arr = [1, 2];
```

---

### `@stylistic/space-before-blocks`
- **Configuration**: `["error", "always"]`
- **Description**: Requires a space before blocks.

**Incorrect:**
```javascript
if (foo){
  bar();
}
```

**Correct:**
```javascript
if (foo) {
  bar();
}
```

---

### `@stylistic/space-before-function-paren`
- **Configuration**: `["error", { "anonymous": "never", "named": "never", "asyncArrow": "always" }]`
- **Description**: Enforces spacing before parentheses in function definitions.

**Incorrect:**
```javascript
function named () {}
const anon = function () {}
const asyncArrow = async() => {}
```

**Correct:**
```javascript
function named() {}
const anon = function() {}
const asyncArrow = async () => {}
```

---

### `@stylistic/space-in-parens`
- **Configuration**: `["error", "never"]`
- **Description**: Disallows spaces inside of parentheses.

**Incorrect:**
```javascript
foo( bar );
```

**Correct:**
```javascript
foo(bar);
```

---

### `@stylistic/keyword-spacing`
- **Configuration**: `["error", { "before": true, "after": true, "overrides": { "if": { "after": false }, "for": { "after": false }, "while": { "after": false } } }]`
- **Description**: Enforces spacing before and after keywords.

**Incorrect:**
```javascript
if(foo) {}
else{ bar(); }
```

**Correct:**
```javascript
if(foo) {}
else { bar(); }
```

---

### `@stylistic/spaced-comment`
- **Configuration**: `["error", "always", { "markers": ["/"] }]`
- **Description**: Enforces a space after `//` or `/*`.

**Incorrect:**
```javascript
//comment
/*comment*/
```

**Correct:**
```javascript
// comment
/* comment */
```

---

### `@stylistic/eol-last`
- **Configuration**: `["error", "always"]`
- **Description**: Enforces a newline at the end of every file.

---

### `@stylistic/no-trailing-spaces`
- **Configuration**: `["error"]`
- **Description**: Disallows spaces at the end of lines.

---

### `@stylistic/no-multi-spaces`
- **Configuration**: `["error"]`
- **Description**: Disallows multiple spaces between tokens.

**Incorrect:**
```javascript
const  x  =  1;
```

**Correct:**
```javascript
const x = 1;
```

---

### `@stylistic/operator-linebreak`
- **Configuration**: `["error", "after", { "overrides": { "?": "before", ":": "before" } }]`
- **Description**: Enforces breaks after operators, except for ternary operators.

---

### `@stylistic/function-paren-newline`
- **Configuration**: `["error", "multiline"]`
- **Description**: Enforces line breaks inside function parentheses if the arguments occupy multiple lines.

---

### `@stylistic/no-whitespace-before-property`
- **Configuration**: `["error"]`
- **Description**: Disallows whitespace before properties.

**Incorrect:**
```javascript
foo .bar
```

**Correct:**
```javascript
foo.bar
```

---

### `@stylistic/padding-line-between-statements`
- **Configuration**: `["error", { "blankLine": "always", "prev": "*", "next": "return" }]`
- **Description**: Requires a blank line before `return` statements.

**Incorrect:**
```javascript
function foo() {
  const x = 1;
  return x;
}
```

**Correct:**
```javascript
function foo() {
  const x = 1;

  return x;
}
```

---

## ESLint Core Rules <a name="eslint-core-rules"></a>

### `curly`
- **Configuration**: `["error", "all"]`
- **Description**: Requires curly braces for all control statements.

**Incorrect:**
```javascript
if (foo) bar();
```

**Correct:**
```javascript
if (foo) {
  bar();
}
```

---

### `no-case-declarations`
- **Configuration**: `["error"]`
- **Description**: Disallows lexical declarations (`let`, `const`, `function`, `class`) in case clauses.
- **Why**: Lexical declarations are visible in the entire switch block, but only initialized when the specific case is reached. This can lead to unexpected errors if another case tries to access the uninitialized variable.

**Incorrect:**
```javascript
switch (foo) {
  case 1:
    let x = 1; // 'x' is hoisted to the top of the switch block but not initialized
    break;
  case 2:
    console.log(x); // Potential ReferenceError or unexpected behavior
    break;
}
```

**Correct:**
```javascript
switch (foo) {
  case 1: { 
    // Braces create a block scope, keeping 'x' local to this case
    let x = 1;
    break;
  }
  case 2:
    // 'x' is not accessible here, avoiding conflicts
    break;
}
```

---

### `default-case`
- **Configuration**: `["error"]`
- **Description**: Requires a `default` case in `switch` statements.

---

### `no-unreachable-loop`
- **Configuration**: `["error"]`
- **Description**: Disallows loops with a body that allows only one iteration.

---

### `no-unsafe-finally`
- **Configuration**: `["error"]`
- **Description**: Disallows control flow statements in `finally` blocks.

---

### `no-useless-return`
- **Configuration**: `["error"]`
- **Description**: Disallows redundant return statements.

---

### `no-return-assign`
- **Configuration**: `["error"]`
- **Description**: Disallows assignment operators in `return` statements.

---

### `no-self-assign`
- **Configuration**: `["error"]`
- **Description**: Disallows assignments where both sides are exactly the same.

---

### `no-global-assign`
- **Configuration**: `["error"]`
- **Description**: Disallows assignments to native objects or read-only global variables.

---

### `no-unneeded-ternary`
- **Configuration**: `["error", { "defaultAssignment": false }]`
- **Description**: Disallows ternary operators when simpler alternatives exist.

**Incorrect:**
```javascript
const x = a ? a : b;
```

**Correct:**
```javascript
const x = a || b;
```

---

### `no-floating-decimal`
- **Configuration**: `["error"]`
- **Description**: Disallows leading or trailing decimal points in numeric literals.

**Incorrect:**
```javascript
const x = .5;
const y = 2.;
```

**Correct:**
```javascript
const x = 0.5;
const y = 2.0;
```

---

### `require-await`
- **Configuration**: `["error"]`
- **Description**: Disallows `async` functions which have no `await` expression.

---

### `no-var`
- **Configuration**: `["error"]`
- **Description**: Requires `let` or `const` instead of `var`.

---

### `prefer-const`
- **Configuration**: `["error"]`
- **Description**: Requires `const` declarations for variables that are never reassigned.

---

### `object-shorthand`
- **Configuration**: `["error", "always"]`
- **Description**: Enforces using shorthand syntax for properties and methods.

**Incorrect:**
```javascript
const bar = {
  foo: foo,
  baz: function() {}
};
```

**Correct:**
```javascript
const bar = {
  foo,
  baz() {}
};
```

---

### `prefer-object-spread`
- **Configuration**: `["error"]`
- **Description**: Enforces the use of object spread instead of `Object.assign`.

---

### `prefer-template`
- **Configuration**: `["error"]`
- **Description**: Enforces the use of template literals instead of string concatenation.

**Incorrect:**
```javascript
const str = "Hello " + name;
```

**Correct:**
```javascript
const str = `Hello ${name}`;
```

---

### `dot-notation`
- **Configuration**: `["error"]`
- **Description**: Enforce dot notation whenever possible.

**Incorrect:**
```javascript
const name = user["name"];
```

**Correct:**
```javascript
const name = user.name;
```

---

### `camelcase`
- **Configuration**: `["error", { "properties": "never", "ignoreDestructuring": false }]`
- **Description**: Enforce camelcase naming convention.

---

### `func-names`
- **Configuration**: `["error", "as-needed"]`
- **Description**: Requires function expressions to have names if they are not clear from context.

---

### `prefer-arrow-callback`
- **Configuration**: `["error", { "allowNamedFunctions": false }]`
- **Description**: Requires arrow functions for callbacks.

---

### `no-console`
- **Configuration**: `process.env.NODE_ENV === "production" ? "error" : "off"`
- **Description**: Disallows the use of `console`.
- **Why**: Console statements are great for debugging but should be removed from production code to keep the console clean and avoid exposing internal data.

**Incorrect (in production):**
```javascript
function login(user) {
  console.log("Logging in user:", user); // Error in production
}
```

**Correct:**
```javascript
function login(user) {
  // Use a proper logging library or remove console before production
}
```

---

### `no-debugger`
- **Configuration**: `process.env.NODE_ENV === "production" ? "error" : "off"`
- **Description**: Disallows the use of `debugger`.
- **Why**: Use of `debugger` in production code can cause the browser to stop execution, leading to a poor user experience.

**Incorrect (in production):**
```javascript
function troubleshoot() {
  debugger; // Error in production
}
```

**Correct:**
```javascript
function troubleshoot() {
  // Use breakpoints in your IDE or browser devtools during development
}
```

---

### `no-alert`
- **Configuration**: `["error"]`
- **Description**: Disallows the use of `alert`, `confirm`, and `prompt`.
- **Why**: These native UI elements are intrusive and non-customizable. Use modern UI components (like Ionic alerts) instead.

**Incorrect:**
```javascript
alert("Please enter a valid email.");
```

**Correct:**
```javascript
// Example using a hypothetical custom alert service
alertService.show("Please enter a valid email.");
```

---

### `no-multi-assign`
- **Configuration**: `["error"]`
- **Description**: Disallows chained assignment expressions.
- **Why**: Chained assignments can be difficult to read and may cause confusion about variable scope.

**Incorrect:**
```javascript
const a = b = c = 1;
```

**Correct:**
```javascript
const a = 1;
const b = 1;
const c = 1;
```

---

### `sort-imports`
- **Configuration**: `["error", { "ignoreCase": false, "ignoreDeclarationSort": true, "ignoreMemberSort": false, "memberSyntaxSortOrder": ["none", "all", "multiple", "single"] }]`
- **Description**: Enforces alphabetical sorting of members in import statements.
- **Why**: Keeps imports predictable and easier to scan.

**Incorrect:**
```javascript
import { b, a } from 'module';
```

**Correct:**
```javascript
import { a, b } from 'module';
```

---

## TypeScript Rules <a name="typescript-eslint-rules"></a>

### `@typescript-eslint/no-explicit-any`
- **Configuration**: `"off"`
- **Description**: Disallows the `any` type.
- **Why it's off**: Allowed where necessary in this project to avoid overly complex type definitions for dynamic data.

---

## Import Rules <a name="import-rules"></a>

### `import/no-unresolved`
- **Configuration**: `["error", { "commonjs": true, "caseSensitive": true }]`
- **Description**: Ensures an imported module can be resolved to a module on the local filesystem.
- **Why**: Catches typos in filenames or incorrect paths early.

**Incorrect:**
```javascript
import { something } from './misspeled-file';
```

**Correct:**
```javascript
import { something } from './correct-file';
```

---

### `import/no-duplicates`
- **Configuration**: `["error"]`
- **Description**: Reports duplicate imports from the same module.
- **Why**: Keeps the import section clean and avoids redundant declarations.

**Incorrect:**
```javascript
import { a } from 'module';
import { b } from 'module';
```

**Correct:**
```javascript
import { a, b } from 'module';
```

---

### `import/order`
- **Configuration**: `["error", { "groups": ["builtin", "external", "internal", "parent", "sibling", "index"], "alphabetize": { "order": "asc", "caseInsensitive": true } }]`
- **Description**: Enforces a consistent order for import statements.
- **Why**: Organizes imports into logical groups (e.g., node built-ins first, then external libraries).

**Incorrect:**
```javascript
import { siblingFunc } from './sibling';
import fs from 'fs'; // Node built-ins should come first
```

**Correct:**
```javascript
import fs from 'fs';
import { siblingFunc } from './sibling';
```

---

### `import/newline-after-import`
- **Configuration**: `["error", { "count": 1 }]`
- **Description**: Enforces one or more blank lines after the last top-level import statement or require call.
- **Why**: Visually separates the import section from the rest of the code.

**Incorrect:**
```javascript
import { foo } from 'bar';
const x = 1;
```

**Correct:**
```javascript
import { foo } from 'bar';

const x = 1;
```

---

### `import/no-cycle`
- **Configuration**: `["error", { "maxDepth": 1 }]`
- **Description**: Forbids a module from importing itself or a module that imports it.
- **Why**: Circular dependencies can lead to runtime errors and make code harder to maintain.

---

### `import/no-self-import`
- **Configuration**: `["error"]`
- **Description**: Forbids a module from importing itself.
- **Why**: Self-imports are redundant and logic-breaking.

---

### `import/no-useless-path-segments`
- **Configuration**: `["error", { "noUselessIndex": true }]`
- **Description**: Forbids unnecessary path segments in import and require statements.
- **Why**: Keeps imports concise.

**Incorrect:**
```javascript
import { something } from './utils/index';
```

**Correct:**
```javascript
import { something } from './utils';
```

---

## Project Specific Rules <a name="project-specific-rules"></a>

The rules in this section are specific to our project's architecture and naming conventions, designed to maintain consistency and enforce best practices throughout the codebase.

### `find-page/modal-picker-item`

In a find page’s search-and-filter card, a field that opens a selection modal uses an Ionic item. Put the field label and its current value inside the row. Ionic supplies keyboard activation and the detail chevron.

```vue
<ion-item button detail @click="selectFacility">
  <ion-label>
    {{ translate("Facility") }}
    <p>{{ selectedFacilityName || translate("All facilities") }}</p>
  </ion-label>
</ion-item>
```

The shared rule checks `SearchFilterCard`, `FindFilterCard`, `UniformFilterLayout`, forwarded `#filters` slots, the inline filter grids and dedicated `*FilterItem.vue` and `*FiltersContent.vue` components. Put card actions outside the filter fields or in an actions slot. A separate per-field clear button can use `type="reset"`. Native selects and popover pickers keep their own controls.

### `no-restricted-imports` (Architectural Restriction)
- **Configuration**: Applied specifically to `@common` and `api`, `client`.
- **Description**: Disallows direct import of `api` or `client` from the `@common` directory within `.vue` files.
- **Why**: To maintain a clean separation of concerns and ensure that Vue components interact with the backend only through services or composables, promoting consistency and reusability.

**Incorrect:**
```vue
<script setup>
import { api } from "@common"; // Restricted import
</script>
```

**Correct:**
```vue
<script setup>
import { userService } from "@/services"; // Use service instead
</script>
```

---

### `no-restricted-syntax` (API Call Restriction)
- **Configuration**: Enforces that `api()` or `client()` are not called directly within `.vue` files.
- **Description**: Disallows calling functions named `api` or `client` directly in Vue components.
- **Why**: This ensures that components don't make direct API calls, promoting reuse through services and simplifying component logic.

**Incorrect:**
```vue
<script setup>
const result = api("/users"); // Prohibited call
</script>
```

**Correct:**
```vue
<script setup>
const result = userService.getUsers(); // Use service method instead
</script>
```

---

### `no-restricted-syntax` (Composable Naming)
- **Configuration**: Enforces that exported functions in `composables/*.ts` start with `use`.
- **Description**: All composable functions must follow the `use` prefix convention. This applies to both named `function` declarations and arrow functions.
- **Why**: Standardizes the naming of Vue composables, making them easily identifiable as reactive logic abstractions.

**Incorrect:**
```typescript
export function getAuthStatus() { ... } // Should start with 'use'
export const fetchUser = () => { ... } // Should start with 'use'
```

**Correct:**
```typescript
export function useAuthStatus() { ... }
export const useFetchUser = () => { ... }
```

---

### `no-restricted-syntax` (Store Naming)
- **Configuration**: Enforces that Pinia stores in `store/*.ts` follow the `use...Store` naming pattern.
- **Description**: Store names must start with `use` and end with `Store`.
- **Why**: Maintains consistency across all Pinia store definitions, following the standard convention for store usage in Vue.

**Incorrect:**
```typescript
export const userStore = defineStore("user", { ... }); // Should follow use...Store
```

**Correct:**
```typescript
export const useUserStore = defineStore("user", { ... });
```

---

### `local/i18n-check-keys` (Translation Key Check)
- **Configuration**: `"error"`
- **Description**: Ensures that any literal string passed to the `translate()` method exists as a key in the application's `locales/en.json` file.
- **Why**: Prevents missing translations and ensures that all user-facing text is properly documented in the locale files before the app is deployed.

**Incorrect:**
```vue
<script setup>
const label = translate("Missing Key"); // "Missing Key" is not in en.json
</script>
```

**Correct:**
```vue
<script setup>
const label = translate("Login"); // "Login" exists in en.json
</script>
```

## Find results and displayed values

A sortable find list uses the Order Manager results header. Show the loaded count or the loaded and total counts when both are known. The current sort label opens a radio popover. If the page supports bulk actions, Select enters selection mode, the leading checkbox selects loaded rows and shows partial selection, and Done leaves selection mode. Use the footer for actions on the selection. Pages without a bulk action can omit Select.

Use the native Order Manager pattern. In an `ion-list-header`, put the labeled tri-state select-all checkbox first when selection is enabled, the count in an `ion-label`, the sort radio popover, then Select/Done. Put bulk actions in an `ion-footer` toolbar. Each app owns its picker, actions and selection state. The rule catches hand-built sort controls, select-all and mode buttons on find pages. Test paging, permissions, keyboard interaction and exported records in the browser.

`accxui-ui/no-dot-separator` flags decorative separators in Vue templates, display strings, joins and translated locale values. Use labeled columns for comparable quantities and secondary text for identifiers. There is no autofix because the right representation depends on what the values mean.

App PRs using the shared workflow check changed source files. For a full audit, run `pnpm lint:results "apps/<app>/src/**/*.{vue,ts,js,json}"` from the workspace. Apps can include the exported `resultsUi` config in their own ESLint config to enforce it on their whole source tree.

## Clickable Ionic labels

Use `<ion-item button>` for an interactive list row containing `ion-label`. Use `<ion-card button>` when the whole card is one action. Preserve the row grid and keep any independently interactive checkbox outside the button. A Vue template restriction rejects a native `<button>` containing `ion-label` or `IonLabel` at any depth. Plain buttons with text or icons are unaffected.

Run `pnpm exec eslint --config scripts/lint/ionic-items.js "apps/<app>/src/**/*.vue"` from AccxUI. The workspace config, shared app config and shared PR workflow all include this check.

## Outlined form fields

`ionic-form/outlined-input` requires `fill="outline"` on every Vue `ion-input` and `ion-textarea`, including their PascalCase equivalents. A bound literal such as `:fill="'outline'"` also works. When forwarding props, put the explicit fill after the binding. Give outlined fields room for their labels outside the clipping area of an `ion-item`. Search bars, selectors, and file pickers use their own controls.

The shared PR workflow checks changed Vue files. Apps can add the exported `inputOutline` to their ESLint config to check the whole app. Run `pnpm exec eslint --config scripts/lint/input-outline.js "apps/<app>/src/**/*.vue"` from AccxUI for a standalone audit.

## Sidebar navigation

Inside a custom Vue `RouterLink` slot, render `<ion-item button :router-link="isExactActive ? undefined : page.url">`. Set the RouterLink destination to the same URL. Vue Router compares the matched route and its parameters. Reselecting the exact page leaves the query, fragment, browser history and scroll position intact. A detail page still links to its parent list. The enclosing `ion-menu-toggle` closes the drawer in either case.

`ionic-menu/preserve-active-route` flags direct router links, inline router pushes or replacements, and identifiable internal hrefs in an Ionic menu or menu toggle. External links and action buttons remain available. The workspace lint and reusable app PR check include this rule. Add the exported `menuNavigation` config to an app’s ESLint config to enforce it on the entire app.
