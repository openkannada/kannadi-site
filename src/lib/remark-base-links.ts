interface MdNode {
  type: string;
  url?: string;
  children?: MdNode[];
}

/** A remark plugin that puts the site's base path in front of links to /paths, as the site's own pages do. */
export function remarkBaseLinks(base: string) {
  const prefix = base.replace(/\/$/, "");
  const walk = (node: MdNode) => {
    if ((node.type === "link" || node.type === "definition") && node.url?.startsWith("/") && !node.url.startsWith("//")) node.url = prefix + node.url;
    node.children?.forEach(walk);
  };
  return () => (tree: MdNode) => walk(tree);
}
