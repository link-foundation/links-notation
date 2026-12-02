/**
 * Build a graph from parsed links. String IDs are interned exactly as written
 * after decoding. Graph handles are array indexes local to this result.
 * Leaf references without definitions remain in the graph with defined=false.
 *
 * @param {import('./Link.js').Link[]} links
 * @returns {{byId: Map<string, number>, roots: number[], nodes: {
 *   id: string|null, defined: boolean, values: number[]
 * }[]}}
 */
export function resolveReferences(links) {
  const byId = new Map();
  const byLink = new Map();
  const nodes = [];
  const pending = [];

  function intern(link) {
    if (byLink.has(link)) {
      return byLink.get(link);
    }
    const { id, values } = link;
    if (id !== null && typeof id !== 'string') {
      throw new TypeError('Expected a string link identifier');
    }

    let handle = id === null ? undefined : byId.get(id);
    if (handle === undefined) {
      handle = nodes.length;
      nodes.push({ id, defined: false, values: [] });
      if (id !== null) {
        byId.set(id, handle);
      }
    }
    byLink.set(link, handle);

    if (id === null || values.length > 0) {
      if (nodes[handle].defined) {
        throw new Error(`Multiple definitions of ${JSON.stringify(id)}`);
      }
      nodes[handle].defined = true;
      pending.push([handle, values]);
    }
    return handle;
  }

  const roots = links.map(intern);
  for (const [handle, values] of pending) {
    nodes[handle].values = values.map(intern);
  }
  return { byId, roots, nodes };
}
