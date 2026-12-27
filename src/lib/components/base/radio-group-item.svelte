<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { getRadioGroupState } from '$lib/states/index.js';
	import { tm } from '$lib/utils/index.js';
	type Props = {
		id: string;
		value: string;
		disabled?: boolean;
		class?: string;
		variant?: 'radio' | 'check';
	};

	let { id, value, disabled = false, class: className, variant = 'check' }: Props = $props();
	const radioGroupState = getRadioGroupState();

	const checked = $derived(radioGroupState.isChecked(value));
	const isDisabled = $derived(radioGroupState.isDisabled() || disabled);

	function handleClick() {
		if (isDisabled) return;
		radioGroupState.setValue(value);
	}
</script>

<button
	{id}
	type="button"
	role="radio"
	aria-checked={checked}
	disabled={isDisabled}
	tabindex={radioGroupState.getTabIndex(value)}
	class={tm(
		'inline-flex size-4 shrink-0 items-center justify-center rounded-full',
		'outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50',
		'disabled:cursor-not-allowed disabled:opacity-50',
		variant === 'radio' && [
			'border',
			checked ? 'border-primary' : 'border-input',
			'in-aria-invalid:border-destructive'
		],
		className
	)}
	onclick={handleClick}
	data-state={checked ? 'checked' : 'unchecked'}
>
	{#if checked}
		{#if variant === 'radio'}
			<span class="size-2 rounded-full bg-primary"></span>
		{:else}
			<Check aria-hidden="true" class="pointer-events-none size-4 stroke-3 text-primary" />
		{/if}
	{/if}
</button>
