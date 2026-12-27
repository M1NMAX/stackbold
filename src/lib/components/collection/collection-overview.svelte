<script lang="ts">
	import { COLLECTION_ICONS } from '$lib/constant/index.js';
	import type { CollectionWithViews } from '$lib/types';
	import { getCollectionPageUrl, pluralize, tm } from '$lib/utils/index.js';
	import { Card } from '$lib/components/base/index.js';

	type Props = {
		collection: CollectionWithViews;
		class?: string;
	};

	let { collection, class: className }: Props = $props();

	const Icon = $derived(COLLECTION_ICONS[collection.icon]);
	const items = $derived(collection._count.items);
</script>

<Card href={getCollectionPageUrl(collection)} class={tm('flex flex-col', className)}>
	<Icon class="size-6 text-primary/80" />
	<div class="grow flex flex-col">
		<h2 class="grow text-sm font-semibold text-nowrap truncate">
			{collection.name}
		</h2>

		<span class="text-xs text-muted-foreground">
			{items === 0 ? 'Empty' : pluralize(items, 'item', 's')}
		</span>
	</div>
</Card>
