<script lang="ts">
	import { tm } from '$lib/utils';
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	type Props = HTMLTextareaAttributes & {
		value: string;
		ghost?: boolean;
		large?: boolean;
	};

	let {
		value = $bindable(''),
		class: className = '',
		ghost = false,
		large = false,
		...rest
	}: Props = $props();

	const shared = $derived(
		tm(
			'col-start-1 row-start-1 box-border shadow-none border-0 p-2 font-[inherit] leading-normal break-words rounded-md',
			'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
			'disabled:cursor-not-allowed disabled:opacity-50 focus:outline focus:outline-primary focus:outline-offset-0',
			ghost && 'focus:outline-none focus-visible:ring-0',
			large && 'text-2xl font-semibold',
			className
		)
	);
</script>

<div class="grid">
	<div aria-hidden="true" class="invisible whitespace-pre-wrap {shared}">{value + ' '}</div>

	<textarea
		bind:value
		rows="1"
		class="w-full min-w-0 resize-none overflow-hidden {shared}"
		{...rest}
	></textarea>
</div>
