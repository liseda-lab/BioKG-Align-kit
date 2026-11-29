/**
 * Removes the first depth-1 heading from a Markdown document. The page layout
 * supplies the single <h1>, so the source file's own H1 would duplicate it.
 */
export default function remarkStripH1() {
  return (tree) => {
    const i = tree.children.findIndex((n) => n.type === 'heading' && n.depth === 1);
    if (i !== -1) tree.children.splice(i, 1);
  };
}
