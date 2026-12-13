// Registers @testing-library/jest-dom's matchers (toHaveTextContent etc.)
// with vitest's expect, including their types.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@solidjs/testing-library";
import { afterEach } from "vitest";

// globals: false turns off testing-library's auto-cleanup, so unmount
// every render after each test here instead of in each file.
afterEach(cleanup);

// jsdom has no layout, so it lacks scrollIntoView, which the menu calls when
// it highlights an item. A no-op is enough.
Element.prototype.scrollIntoView ??= () => {};

// The router scrolls to the top on navigation; jsdom doesn't implement scrollTo.
window.scrollTo = () => {};
