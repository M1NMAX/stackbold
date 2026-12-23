<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import { ItemCard } from './index.js';
	import { type Item, type View } from '@prisma/client';
	import { ITEMS_CHUNK_SIZE, NO_ITEMS } from '$lib/constant/index.js';
	import { Button } from '$lib/components/base/index.js';

	type Props = {
		view: View;
		items: Item[];
		isTaskModeEnabled: boolean;
		clickOpenItem: (id: string) => void;
	};

	let { view, items, isTaskModeEnabled, clickOpenItem }: Props = $props();
	let multiplier = $state(1);
	const renderLimit = $derived(ITEMS_CHUNK_SIZE * multiplier);
</script>

{#if items.length === 0}
	<p class="text-center">{NO_ITEMS}</p>
{:else}
	<div class="h-full space-y-2 grow">
		{#each items.slice(0, renderLimit) as item (item.id)}
			<ItemCard {item} {view} {isTaskModeEnabled} {clickOpenItem} />
		{/each}

		{#if items.length > renderLimit}
			<Button theme="ghost" variant="menu" class="justify-center" onclick={() => (multiplier += 1)}>
				<ArrowDown />
				Load more
			</Button>
		{/if}
	</div>
{/if}
