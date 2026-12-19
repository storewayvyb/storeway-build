# Builder document model

A page is one JSON tree. Every visible thing is a node, and a node can hold child nodes.

    page > section > container > row > button > text

- The button label is a real `text` child, so it can be selected, edited, styled and
  restyled per device like any other node.
- Each node has `props`, `style` (base, tablet, mobile), `children`, optional `bindings`
  (live store data) and per-device `hidden`.
- Drag and drop = `moveNode` (the whole subtree moves). Nesting rules come from the
  component registry (`canHaveChildren`, `allowedChildren`, `allowedParents`).
- Every edit returns a new document, so undo/redo is a stack of documents.
- Style keys are whitelisted and values sanitized before CSS is generated. Merchants never
  supply raw HTML or JavaScript.
- Fluid sizing: tokens in `@storeway/design-tokens` use `clamp()` so type and spacing scale
  smoothly with the viewport instead of jumping at breakpoints.
- Publishing: validate, save an immutable `PageVersion`, then switch `publishedVersionId`.
