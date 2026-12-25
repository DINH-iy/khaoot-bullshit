import type { EdgeMark } from '@party/contracts';

/**
 * Where a stored part's lines reach its edges, from the moment the server stores the picture until the phone hands the
 * part in (seconds later). Only for *lines up*; after a restart in between, that part simply has no lines to compare.
 */
const edges = new Map<string, EdgeMark[]>();
export function rememberEdges(assetId: string, marks: EdgeMark[]) { edges.set(assetId, marks); if (edges.size > 2000) edges.delete(edges.keys().next().value!); }
export function edgesOf(assetId: string | undefined): EdgeMark[] | undefined { return assetId === undefined ? undefined : edges.get(assetId); }
