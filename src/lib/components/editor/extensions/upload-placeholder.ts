import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const uploadPlaceholderKey = new PluginKey<DecorationSet>('uploadPlaceholder');

type Meta = { add: { id: string; at: number } } | { remove: { id: string } };

export const UploadPlaceholder = Extension.create({
	name: 'uploadPlaceholder',
	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: uploadPlaceholderKey,
				state: {
					init: () => DecorationSet.empty,
					apply(tr, set) {
						set = set.map(tr.mapping, tr.doc);

						const meta = tr.getMeta(uploadPlaceholderKey) as Meta | undefined;
						if (!meta) return set;

						if ('add' in meta) {
							const el = document.createElement('div');
							el.className = 'upload-skeleton';
							set = set.add(tr.doc, [Decoration.widget(meta.add.at, el, { id: meta.add.id })]);
						} else if ('remove' in meta) {
							const id = meta.remove.id;
							set = set.remove(set.find(undefined, undefined, (s) => s.id === id));
						}
						return set;
					}
				},
				props: {
					decorations(state) {
						return uploadPlaceholderKey.getState(state);
					}
				}
			})
		];
	}
});

export function findPlaceholder(state: EditorState, id: string) {
	const found = uploadPlaceholderKey
		.getState(state)
		?.find(undefined, undefined, (s) => s.id === id);
	return found?.length ? found[0].from : null;
}
