/**
 * GitHub renders a ```math fence as display maths. remark-math only knows the
 * $$…$$ form, so turn those fences into the node remark-math itself produces.
 */
export default function remarkMathFences() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'code' && child.lang === 'math') {
        return {
          type: 'math',
          value: child.value,
          data: { hName: 'pre', hChildren: [{ type: 'element', tagName: 'code', properties: { className: ['language-math', 'math-display'] }, children: [{ type: 'text', value: child.value }] }] },
        };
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
