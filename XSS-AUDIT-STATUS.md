# XSS audit — v40

## Runtime protections

The early-loaded `applebook-xss-guard.js` sanitizes HTML-string DOM sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, template HTML, ShadowRoot HTML and `Range.createContextualFragment`). It strips active content and dangerous attributes, constrains iframe embeds to the approved YouTube privacy host, filters URL schemes, blocks `srcdoc` and `document.write`, guards reflected URL properties, and checks attribute-node mutation APIs. Trusted Types is enabled where supported by the hosting CSP.

## Remaining source-level work

Legacy app renderers still construct HTML strings. Their dynamic text values are generally escaped through the app's `esc`/`E` helpers and the runtime guard sanitizes the final markup, but this is defense-in-depth rather than proof of zero DOM-XSS. The static audit reports the remaining sink counts. A complete DOM-construction rewrite should be done incrementally with browser regression tests for every route and user-generated field; bulk replacement without those tests would risk breaking the app.

## Validation limits

Node syntax and static checks run in the build. No real browser DOM-XSS corpus, cross-browser fuzzing, or penetration test was run in this environment.
