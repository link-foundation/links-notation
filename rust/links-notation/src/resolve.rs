//! Optional consumer-side resolution of string references into graph edges.

use crate::LiNo;
use std::collections::{HashMap, VecDeque};
use std::fmt;

/// One node of a resolved graph. Handles are positions in the graph's node list.
#[derive(Debug, PartialEq, Eq)]
pub struct ResolvedLink {
    pub id: Option<String>,
    /// False for a reference with no corresponding definition.
    pub defined: bool,
    /// Local handles in the original value order.
    pub values: Vec<usize>,
}

/// A graph resolved from a Links Notation forest.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct ResolvedGraph {
    pub by_id: HashMap<String, usize>,
    pub roots: Vec<usize>,
    pub nodes: Vec<ResolvedLink>,
}

/// Two distinct nodes define the same textual identifier.
#[derive(Debug, PartialEq, Eq)]
pub struct DuplicateDefinition(pub String);

impl fmt::Display for DuplicateDefinition {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "Multiple definitions of {:?}", self.0)
    }
}

impl std::error::Error for DuplicateDefinition {}

/// Intern identifiers and resolve ordered edges, including forward references and cycles.
/// A named leaf without values is a reference. Anonymous links have local handles.
/// The input forest is preserved.
pub fn resolve_references(links: &[LiNo<String>]) -> Result<ResolvedGraph, DuplicateDefinition> {
    let mut graph = ResolvedGraph::default();
    let mut pending = VecDeque::new();

    for link in links {
        let handle = graph.intern(link, &mut pending)?;
        graph.roots.push(handle);
    }
    while let Some((handle, values)) = pending.pop_front() {
        let edges = values
            .iter()
            .map(|value| graph.intern(value, &mut pending))
            .collect::<Result<Vec<_>, _>>()?;
        graph.nodes[handle].values = edges;
    }
    Ok(graph)
}

impl ResolvedGraph {
    fn intern<'a>(
        &mut self,
        link: &'a LiNo<String>,
        pending: &mut VecDeque<(usize, &'a [LiNo<String>])>,
    ) -> Result<usize, DuplicateDefinition> {
        let (id, values) = match link {
            LiNo::Ref(id) => (Some(id), &[][..]),
            LiNo::Link { id, values } => (id.as_ref(), values.as_slice()),
        };
        let handle = if let Some(handle) = id.and_then(|id| self.by_id.get(id)) {
            *handle
        } else {
            let handle = self.nodes.len();
            self.nodes.push(ResolvedLink {
                id: id.cloned(),
                defined: false,
                values: Vec::new(),
            });
            if let Some(id) = id {
                self.by_id.insert(id.clone(), handle);
            }
            handle
        };
        if id.is_none() || !values.is_empty() {
            if let Some(id) = id.filter(|_| self.nodes[handle].defined) {
                return Err(DuplicateDefinition(id.clone()));
            }
            self.nodes[handle].defined = true;
            pending.push_back((handle, values));
        }
        Ok(handle)
    }
}
