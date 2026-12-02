import type { byYAMLviewer as initialize } from "./index.mjs";

declare global {
  var byYAMLviewer: typeof initialize;
}
