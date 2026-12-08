<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Menu from '@lucide/svelte/icons/menu';
	import { tm } from '$lib/utils/index.js';
	import { Button } from '$lib/components/base/index.js';
	import { ANIMATION_DURATION, PAGE_ICONS } from '$lib/constant/index.js';
	import { getSidebarState } from '$lib/components/sidebar/index.js';
	import { UserMenu } from '$lib/components/user/index.js';
	import { fly } from 'svelte/transition';

	type Props = {
		icon?: string;
		title: string;
		children: Snippet;
		isBase?: boolean;
		initialHeading?: boolean;
		topActions?: Snippet;
		footer?: Snippet;
		class?: string;
		contentClass?: string;
	};
	let {
		icon,
		title,
		children,
		isBase = false,
		initialHeading = true,
		topActions,
		footer,
		class: className,
		contentClass
	}: Props = $props();

	const sidebarState = getSidebarState();
	let isSmHeadingVisible = $state(false);

	function onscroll(e: Event) {
		const targetEl = e.currentTarget as HTMLElement;
		isSmHeadingVisible = targetEl.scrollTop > 0;
	}
</script>

<svelte:head>
	<title>{title ? `${title} -` : ''} Stackbold</title>
</svelte:head>

<main
	class={tm(
		'grow h-full flex flex-col gap-y-1 rounded-md bg-card text-secondary-foreground overflow-hidden',
		className
	)}
>
	<header class="py-2 md:py-4 px-2 md:px-4">
		<div
			class={tm(
				'flex items-center gap-x-2',
				sidebarState.isOpen && topActions ? 'justify-end' : 'justify-between'
			)}
		>
			{#if !sidebarState.isOpen}
				<Button
					theme="secondary"
					variant="icon"
					onclick={() => sidebarState.open()}
					class={tm(sidebarState.isOpen ? 'hidden' : 'hidden lg:flex')}
				>
					<Menu />
				</Button>
			{/if}

			{#if isBase}
				<UserMenu class="flex lg:hidden" />
			{:else}
				<Button
					theme="secondary"
					variant="icon"
					class="flex lg:hidden"
					onclick={() => history.back()}
				>
					<ChevronLeft />
				</Button>
			{/if}

			{#if isSmHeadingVisible}
				{@render heading(false)}
			{:else}
				<div class="grow"></div>
			{/if}

			{@render topActions?.()}
		</div>

		{#if initialHeading && !isSmHeadingVisible}
			{@render heading(true)}
		{/if}
	</header>

	<div
		{onscroll}
		class={tm(
			'h-full w-full flex flex-col gap-y-2 py-2 px-2 md:px-4 mx-auto overflow-x-hidden overflow-y-auto hd-scroll',
			contentClass
		)}
	>
		{@render children()}
	</div>

	{@render footer?.()}
</main>

{#snippet heading(isBig: boolean)}
	<div
		transition:fly={{ y: 8, duration: ANIMATION_DURATION }}
		class={tm('w-full flex items-center gap-x-2', isBig ? 'pt-2 lg:pt-4' : '')}
	>
		{#if icon}
			{@const Icon = PAGE_ICONS[icon.toLowerCase()]}
			<Icon class={tm('shrink-0', isBig ? 'size-6' : 'size-4')} />
		{/if}
		<h1 class={tm('grow font-semibold', isBig ? 'text-2xl' : 'text-lg')}>{title}</h1>
	</div>
{/snippet}
