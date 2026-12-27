<script lang="ts">
	import { Color, type Item, PropertyType, type View, ViewType } from '@prisma/client';
	import {
		getInitialItemsGroup,
		groupItemsByPropertyValue,
		ItemBoardView,
		ItemListView,
		ItemTableView
	} from './index.js';
	import { Accordion, AccordionItem, Badge, Checkbox } from '$lib/components/base/index.js';
	import { getOption, getPropertyColor } from '$lib/utils/index.js';
	import { getPropertyState } from '$lib/components/property/index.js';
	import type { PropertyWithOptions } from '$lib/types.js';

	type Props = {
		view: View;
		items: Item[];
		scrollTop: number;
		isTaskModeEnabled: boolean;
		clickOpenItem: (id: string) => void;
	};

	let { view, items, scrollTop, isTaskModeEnabled, clickOpenItem }: Props = $props();
	const propertyState = getPropertyState();

	function shouldRenderEmptyGroups(len: number) {
		if (view.hideEmptyGroups) return len !== 0;
		return true;
	}
</script>

{#if !view.groupBy}
	{@render itemView(items)}
{:else}
	{@const targetProperty = propertyState.getProperty(view.groupBy)}
	{#if targetProperty}
		{@const groupedItems = items.reduce(
			groupItemsByPropertyValue(view.groupBy),
			getInitialItemsGroup(targetProperty)
		)}

		{#if view.type === ViewType.BOARD}
			<div class="grow space-y-2">
				<div class="h-full flex gap-x-4 pb-4 overflow-x-auto">
					{#each Object.keys(groupedItems) as key (`group-item-${key}`)}
						{#if shouldRenderEmptyGroups(groupedItems[key].length)}
							{@const color = getPropertyColor(targetProperty, key)}
							<ItemBoardView
								{key}
								{view}
								{scrollTop}
								{clickOpenItem}
								{isTaskModeEnabled}
								items={groupedItems[key]}
							>
								{#snippet header()}
									{@render groupLabel(key, targetProperty, color, groupedItems[key].length)}
								{/snippet}
							</ItemBoardView>
						{/if}
					{/each}
				</div>
			</div>
		{:else}
			<Accordion isMulti value={Object.keys(groupedItems).map((k) => `accordion-item-${k}`)}>
				{#each Object.keys(groupedItems) as key (`group-item-${key}`)}
					{#if shouldRenderEmptyGroups(groupedItems[key].length)}
						{@const color = getPropertyColor(targetProperty, key)}
						<AccordionItem id={`accordion-item-${key}`}>
							{#snippet header()}
								{@render groupLabel(key, targetProperty, color, groupedItems[key].length)}
							{/snippet}
							{@render itemView(groupedItems[key])}
						</AccordionItem>
					{/if}
				{/each}
			</Accordion>
		{/if}
	{/if}
{/if}

{#snippet itemView(items: Item[])}
	<div class="grow space-y-2">
		{#if view.type === ViewType.TABLE}
			<ItemTableView {view} {items} {isTaskModeEnabled} {clickOpenItem} />
		{:else if view.type === ViewType.LIST}
			<ItemListView {view} {items} {isTaskModeEnabled} {clickOpenItem} />
		{:else if view.type === ViewType.BOARD}
			<ItemBoardView key="" {scrollTop} {view} {items} {isTaskModeEnabled} {clickOpenItem}>
				{#snippet header()}
					<div class="w-full flex justify-center items-center gap-x-2">
						No grouping properties have been selected for this view
					</div>
				{/snippet}
			</ItemBoardView>
		{/if}
	</div>
{/snippet}

{#snippet groupLabel(key: string, property: PropertyWithOptions, color: Color, count: number)}
	<div class="grow flex items-center gap-2">
		{#if property.type === PropertyType.CHECKBOX}
			<Checkbox checked={key === 'true'} disabled />
			{property.name}
		{:else}
			<Badge {color}>
				{@const option = getOption(property.options, key)}
				{option ? option.value : `No ${property.name}`}
			</Badge>
		{/if}
		{#if !view.hideItemCounts}
			<span class="text-sm font-semibold"> {count} </span>
		{/if}
	</div>
{/snippet}
