/**
 * Makes the two kinds of wide content in rendered Markdown scroll inside their
 * own box instead of widening the page, and keeps that box keyboard-reachable
 * (WCAG 2.1.1):
 *  - a table is wrapped in a focusable, labelled scroll container, leaving the
 *    table element itself (and its semantics) untouched; a table of six or more
 *    columns is also marked `table-wide`, which the stylesheet keeps unwrapped;
 *  - a displayed formula (KaTeX's .katex-display, which scrolls when it is
 *    wider than the text column) is made focusable.
 * Runs after rehype-katex.
 */
const classes = (node) => {
  const c = node.properties?.className;
  return Array.isArray(c) ? c : typeof c === 'string' ? c.split(/\s+/) : [];
};

const WIDE_FROM = 6;
const elements = (node, tag) => (node.children ?? []).filter((c) => c.type === 'element' && c.tagName === tag);
const columnCount = (table) => {
  const head = elements(table, 'thead')[0] ?? elements(table, 'tbody')[0];
  const row = head ? elements(head, 'tr')[0] : undefined;
  return row ? elements(row, 'th').length + elements(row, 'td').length : 0;
};

export default function rehypeWrapTables() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type !== 'element') return child;
      if (child.tagName === 'table') {
        // a table with many columns (the results tables) keeps each cell on one
        // line and scrolls sideways, instead of wrapping numbers and names
        if (columnCount(child) >= WIDE_FROM) {
          child.properties = { ...child.properties, className: [...classes(child), 'table-wide'] };
        }
        return {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-scroll'], tabIndex: 0, role: 'region', ariaLabel: 'Table' },
          children: [child],
        };
      }
      if (classes(child).includes('katex-display')) {
        child.properties = { ...child.properties, tabIndex: 0 };
        return child;
      }
      walk(child);
      return child;
    });
  };
  return (tree) => {
    walk(tree);
    return tree;
  };
}
