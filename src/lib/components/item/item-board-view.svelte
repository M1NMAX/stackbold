<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import type { Snippet } from 'svelte';
	import { type Item, type View } from '@prisma/client';
	import { getItemState, ItemCard } from './index.js';
	import { tm } from '$lib/utils/index.js';
	import { Button } from '$lib/components/base/index.js';
	import { ITEMS_CHUNK_SIZE } from '$lib/constant/index.js';

	type Props = {
		key: string;
		view: View;
		items: Item[];
		header: Snippet;
		scrollTop: number;
		isTaskModeEnabled: boolean;
		clickOpenItem: (id: string) => void;
	};

	let { key, view, items, header, scrollTop, isTaskModeEnabled, clickOpenItem }: Props = $props();

	let multiplier = $state(1);
	let dragover = $state(false);

	const isSticky = $derived(scrollTop > 120);
	const renderLimit = $derived(ITEMS_CHUNK_SIZE * multiplier);
	const itemState = getItemState();

	function ondragover(e: DragEvent) {
		e.preventDefault();
		dragover = true;
	}

	function ondragleave(e: DragEvent) {
		e.preventDefault();
		dragover = false;
	}

	async function ondrop(e: DragEvent) {
		dragover = false;
		if (!e.dataTransfer) return;
		e.dataTransfer.dropEffect = 'move';
		const id = e.dataTransfer.getData('text/plain');
		if (!id || !view.groupBy) return;
		await itemState.updPropertyRef(id, { id: view.groupBy, value: key });
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={tm('h-full min-w-96 grow flex flex-col rounded-md', dragover && 'bg-secondary/50')}
	{ondrop}
	{ondragover}
	{ondragleave}
>
	<div
		class={tm(
			'z-0 lg:z-10 h-9 w-full flex items-center py-1 px-1.5 rounded-md border-2 border-secondary shrink-0',
			isSticky && 'bg-secondary',
			items.length > 0 && 'rounded-b-none'
		)}
		style="transform: translateY({Math.max(0, scrollTop - 130)}px)"
	>
		{@render header()}
		<!-- {#if isSticky}
			<div
				class="absolute -top-[200px] left-0 -z-10 w-full h-[200px] bg-secondary rounded-md"
			></div>
		{/if} -->
	</div>

	{#if items.length > 0}
		<div
			class={tm(
				'relative z-0 h-fit w-full flex flex-col items-start gap-2 p-2 rounded-md rounded-t-none border-b-2 border-x-2 border-secondary/70',
				dragover && 'h-full',
				isSticky && 'pt-4'
			)}
		>
			{#each items.slice(0, renderLimit) as item (item.id)}
				<ItemCard rows {item} {view} {isTaskModeEnabled} {clickOpenItem} />
			{/each}
			{#if items.length > renderLimit}
				<Button
					theme="ghost"
					variant="menu"
					class="justify-center"
					onclick={() => (multiplier += 1)}
				>
					<ArrowDown />
					Load more
				</Button>
			{/if}
		</div>
	{/if}
</div>
