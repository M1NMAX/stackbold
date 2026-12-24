<script module>
	let editing = $state('');
</script>

<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import { ItemMenu, getItemState } from './index.js';
	import { PropertyValue, getPropertyState } from '$lib/components/property/index.js';
	import { ViewType, type Item, type View } from '@prisma/client';
	import type { RouterInputs } from '$lib/trpc/router';
	import { DEBOUNCE_INTERVAL, MAX_ITEM_NAME_LENGTH } from '$lib/constant/index.js';
	import debounce from 'debounce';
	import { Button, Checkbox } from '$lib/components/base/index.js';
	import { clickOutside } from '$lib/actions/index.js';
	import { getPropertyRef, isPropertyVisible, tm, useId } from '$lib/utils/index.js';

	type Props = {
		view: View;
		item: Item;
		rows?: boolean;
		isTaskModeEnabled: boolean;
		clickOpenItem: (id: string) => void;
	};

	let { view, item, rows = false, isTaskModeEnabled, clickOpenItem }: Props = $props();
	const draggable = $derived.by(() => view.type === ViewType.BOARD && view.groupBy != null);
	const propertyState = getPropertyState();
	const itemState = getItemState();
	const itemInputId = useId('item-input-id');

	const updItemDebounced = debounce(updItem, DEBOUNCE_INTERVAL);
	async function updItem(args: RouterInputs['items']['update']) {
		await itemState.updItem(args);
	}

	async function onIsDoneChange() {
		await updItem({ id: item.id, isDone: !item.isDone });
	}

	function handleOnInput(e: Event) {
		e.stopPropagation();
		const targetEl = e.target as HTMLInputElement;

		const id = targetEl.dataset.id!;
		const name = targetEl.value;
		if (item.name === name) return;
		updItemDebounced({ id, name });
	}

	function onclick(e: MouseEvent) {
		e.stopPropagation();
		clickOpenItem(item.id);
	}

	async function saveAndClose(target: HTMLInputElement) {
		const id = target.dataset.id!;
		const name = target.value;
		if (item.name !== name) {
			await updItem({ id, name });
		}
		stopEditing();
	}

	function onclickSave(e: MouseEvent) {
		e.stopPropagation();
		saveAndClose(e.target as HTMLInputElement);
	}

	function onclickoutside(e: CustomEvent) {
		e.stopPropagation();
		saveAndClose(e.target as HTMLInputElement);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key !== 'Enter' && e.key !== 'Escape') return;
		e.stopPropagation();
		saveAndClose(e.target as HTMLInputElement);
	}

	function stopPropagation(e: MouseEvent) {
		e.stopPropagation();
	}

	function startEditing(e: MouseEvent, id: string) {
		e.stopPropagation();
		editing = id;
	}

	function stopEditing() {
		editing = '';
	}

	function isEditing(id: string) {
		return editing === id;
	}

	function ondragstart(e: DragEvent) {
		e.stopPropagation();
		if (!e.dataTransfer) return;
		e.dataTransfer.effectAllowed = 'move';
		e.dataTransfer.dropEffect = 'move';
		e.dataTransfer.setData('text/plain', item.id);
	}

	$effect(() => {
		if (!editing) return;
		document.getElementById(editing)?.focus();
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
	{draggable}
	tabindex="0"
	role="button"
	{onclick}
	{ondragstart}
	class={tm(
		'w-full flex items-start gap-x-2.5 py-1.5 px-2 rounded-md select-none bg-secondary/50 hover:bg-secondary/60 group',
		item.id === itemState.active && 'outline outline-primary outline-offset-1'
	)}
>
	{#if isTaskModeEnabled}
		<div class="flex h-7 shrink-0 items-center">
			<Checkbox
				size="lg"
				checked={item.isDone}
				onchange={onIsDoneChange}
				onclick={stopPropagation}
			/>
		</div>
	{/if}

	<div class="grow flex flex-col gap-y-1.5">
		{#if isEditing(itemInputId)}
			<div class="relative w-full">
				<input
					use:clickOutside
					id={itemInputId}
					data-id={item.id}
					value={item.name}
					maxlength={MAX_ITEM_NAME_LENGTH}
					oninput={handleOnInput}
					onkeydown={handleKeydown}
					{onclickoutside}
					onclick={stopPropagation}
					class="w-full h-7 p-1 pr-7 text-md font-semibold focus:outline-none focus-within:ring-1 focus-within:ring-primary rounded-md bg-secondary/30"
				/>

				<Button
					type="button"
					variant="cicon"
					class="absolute right-0.5 top-0.5"
					onclick={onclickSave}
				>
					<Check />
				</Button>
			</div>
		{:else}
			<div class="w-full flex justify-between items-center gap-x-1.5">
				<p
					class={tm(
						'text-base font-semibold grow truncate',
						isTaskModeEnabled && item.isDone
							? 'text-muted-foreground line-through decoration-primary decoration-2'
							: ''
					)}
				>
					{item.name}
				</p>
				<div
					class="hidden lg:flex items-center gap-x-1.5 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
				>
					<Button theme="ghost" variant="cicon" onclick={(e) => startEditing(e, itemInputId)}>
						<PencilLine />
					</Button>
					<ItemMenu id={item.id} name={item.name} {clickOpenItem} align="end" />
				</div>
			</div>
		{/if}

		{#if !rows}
			<div class="flex flex-row items-end flex-wrap gap-2">
				{@render propertiesListing()}
			</div>
		{:else}
			{@render propertiesListing()}
		{/if}
	</div>
</div>

{#snippet propertiesListing()}
	{#each propertyState.properties as property (property.id)}
		{#if isPropertyVisible(view, property.id)}
			{@const propertyRef = getPropertyRef(item.properties, property.id)}
			{#if propertyRef}
				<PropertyValue {item} {property} {view} />
			{/if}
		{/if}
	{/each}
{/snippet}
