<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Trash from '@lucide/svelte/icons/trash';
	import Star from '@lucide/svelte/icons/star';
	import StarOff from '@lucide/svelte/icons/star-off';
	import SquareCheckBig from '@lucide/svelte/icons/square-check-big';
	import Layers from '@lucide/svelte/icons/layers';
	import type { Collection } from '@prisma/client';
	import { getDeleteModalState, ModalState } from '$lib/states/index.js';
	import { getCollectionState } from './index.js';
	import {
		AdaptiveWrapper,
		Button,
		buttonVariants,
		HSeparator,
		Label,
		Switch,
		Tooltip
	} from '$lib/components/base/index.js';
	import { Info } from '@lucide/svelte';

	type Props = {
		collection: Collection;
		refresh: () => Promise<void>;
	};

	let { collection, refresh }: Props = $props();

	let wrapper = new ModalState();

	const collectionState = getCollectionState();
	const deleteModal = getDeleteModalState();

	async function duplicateCollection() {
		wrapper.close();
		await collectionState.duplicateCollection(collection.id);
	}

	async function toggleFavState() {
		wrapper.close();
		await collectionState.updCollection({
			id: collection.id,
			isPinned: !collection.isPinned
		});
	}

	async function toggleItemsOnlyMode() {
		wrapper.close();

		const itemsOnly = !collection.itemsOnly;

		if (itemsOnly) await refresh();
		await collectionState.updCollection({
			id: collection.id,
			itemsOnly
		});
	}

	async function toggleTaskMode() {
		wrapper.close();
		await collectionState.updCollection({
			id: collection.id,
			isTaskModeEnabled: !collection.isTaskModeEnabled
		});
	}

	async function deleteCollection() {
		wrapper.close();
		deleteModal.open({
			type: 'collection',
			id: collection.id,
			name: collection.name,
			fun: async () => await collectionState.deleteCollection(collection.id, true)
		});
	}
</script>

<AdaptiveWrapper
	bind:open={wrapper.isOpen}
	floatingAlign="end"
	triggerClass={buttonVariants({ theme: 'secondary', variant: 'icon' })}
>
	{#snippet trigger()}
		<Ellipsis />
	{/snippet}

	<Tooltip triggerBy={`collection-${collection.id}-item-only-tt`} placement="left">
		Hide other content and organize items in views
	</Tooltip>
	<Label
		id={`collection-${collection.id}-item-only-tt`}
		for={`collection-${collection.id}-items-only-mode`}
		compact
		hoverEffect
	>
		<Layers />
		<span class="grow"> Show only items </span>
		<Switch
			id={`collection-${collection.id}-items-only-mode`}
			checked={collection.itemsOnly}
			onchange={() => toggleItemsOnlyMode()}
		/>
	</Label>

	<Label for={`collection-${collection.id}-task-mode`} compact hoverEffect>
		<SquareCheckBig />
		<span class="grow"> Show items as task </span>
		<Switch
			id={`collection-${collection.id}-task-mode`}
			checked={collection.isTaskModeEnabled}
			onchange={() => toggleTaskMode()}
		/>
	</Label>

	<HSeparator />

	<Button theme="ghost" variant="menu" onclick={() => toggleFavState()}>
		{#if collection.isPinned}
			<StarOff />
			<span> Remove from favorites </span>
		{:else}
			<Star />
			<span> Add to favorites </span>
		{/if}
	</Button>

	<Button theme="ghost" variant="menu" onclick={() => duplicateCollection()}>
		<Copy />
		<span>Duplicate</span>
	</Button>

	<HSeparator />

	<Button theme="danger" variant="menu" onclick={() => deleteCollection()}>
		<Trash />
		<span>Delete</span>
	</Button>
</AdaptiveWrapper>
