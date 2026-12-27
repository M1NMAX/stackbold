import type { EditorState, Transaction } from '@tiptap/pm/state';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { ITEM_NODE_NAME } from './item';

export function buildPruneTr(state: EditorState, deadIds: Set<string>): Transaction | null {
	const seen = new Set<string>();
	const ranges: [number, number][] = [];

	state.doc.descendants((node, pos) => {
		if (node.type.name !== ITEM_NODE_NAME) return;
		const id = node.attrs.id as string;
		if (deadIds.has(id) || seen.has(id)) ranges.push([pos, pos + node.nodeSize]);
		else seen.add(id);
	});

	if (!ranges.length) return null;

	const tr = state.tr;
	for (const [from, to] of ranges.reverse()) tr.delete(from, to);
	return tr.setMeta('addToHistory', false).setMeta('prune', true);
}

export function createPrunePlugin(getDeadIds: () => Set<string>) {
	return new Plugin({
		key: new PluginKey('itemPrune'),
		appendTransaction(trs, _old, newState) {
			if (!trs.some((t) => t.docChanged)) return null;
			return buildPruneTr(newState, getDeadIds());
		}
	});
}
