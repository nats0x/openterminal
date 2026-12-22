import { t } from "../i18n/index.js";

// An error that the viewer can tell in its own language: the connector answers in Spanish and
// sends the text and its values apart.
export const fault = (text, values, status = 400) =>
  Object.assign(Error(t(text, values)), { text, values, status });
