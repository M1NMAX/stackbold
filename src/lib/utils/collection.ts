import { DEFAULT_COLLECTION_SHORT_VIEW_ID } from '$lib/constant';
import type { CollectionWithViews, SearchableCollection } from '$lib/types';

export function preSearchData(data: CollectionWithViews[]) {
	return data
		.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
		.map((c) => ({
			id: c.id,
			name: c.name,
			icon: c.icon,
			items: [],
			groupItemsByViews: c.groupItemsByViews,
			views: c.views.map((v) => ({ shortId: v.shortId }))
		}));
}

export function applyFilter(data: SearchableCollection[], term: string) {
	const pattern = new RegExp(term, 'i');
	return data
		.filter((e) => pattern.test(e.name) || e.items.some((i) => pattern.test(i.name)))
		.map((e) => ({
			...e,
			items: pattern.test(e.name) ? e.items : e.items.filter((i) => pattern.test(i.name))
		}));
}

export function getCollectionPageUrl(collection: CollectionWithViews | SearchableCollection) {
	const base = `/collections/${collection.id}`;
	if (!collection.groupItemsByViews) return base;
	return `${base}?view=${getCollectionView(collection)}`;
}

function getCollectionView(collection: CollectionWithViews | SearchableCollection) {
	if (typeof window === 'undefined') return DEFAULT_COLLECTION_SHORT_VIEW_ID;

	const key = `collection-${collection.id}-view`;
	const stored = localStorage.getItem(key);
	const parsed = stored ? JSON.parse(stored) : null;

	if (!parsed || !collection.views.some((v) => v.shortId === parsed)) {
		localStorage.setItem(key, JSON.stringify(DEFAULT_COLLECTION_SHORT_VIEW_ID));
		return DEFAULT_COLLECTION_SHORT_VIEW_ID;
	}

	return +parsed;
}
