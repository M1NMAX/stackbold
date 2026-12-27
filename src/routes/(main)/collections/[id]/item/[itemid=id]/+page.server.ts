import { createContext } from '$lib/trpc/context';
import { createCaller } from '$lib/trpc/router';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const itemId = event.params.itemid;

	const caller = createCaller(await createContext(event));

	const item = await caller.items.load(itemId);
	if (!item) error(404, 'Item not found');

	return {
		itemId,
		item,
		insidePanel: false
	};
};
