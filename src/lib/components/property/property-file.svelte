<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Download from '@lucide/svelte/icons/download';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import {
		AdaptiveWrapper,
		Badge,
		Button,
		buttonVariants,
		HSeparator
	} from '$lib/components/base/index.js';
	import {
		ALLOWED_ATTACHMENT_TYPES,
		ALLOWED_IMAGES_TYPES,
		DEFAULT_STRING_DELIMITER,
		FILE_ICONS,
		MAX_FILE_NAME_OVERVIEW_LENGTH,
		MAX_PROPERTY_FILE_COUNT,
		MAX_VISIBLE_FILES
	} from '$lib/constant/index.js';
	import type { Nullable } from '$lib/types.js';
	import type { Property } from '@prisma/client';
	import { getToastState, ModalState } from '$lib/states/index.js';
	import {
		extractFilenameFromUrl,
		getIconKey,
		joinFilesName,
		separateMultiselectOptions,
		tm,
		truncateTextMiddle,
		uploadFileToUrl,
		useId,
		validateFile
	} from '$lib/utils/index.js';
	import { getItemState } from '$lib/components/item/index.js';

	type Props = {
		id?: string;
		itemId: string;
		value: string;
		property: Property;
		buttonClass?: string;
	};

	let { id = useId(), itemId, value, property, buttonClass }: Props = $props();
	let files = $derived(separateMultiselectOptions(value));
	let input = $state<HTMLInputElement | null>(null);
	let selected = $state<Nullable<string>>(null);
	const wrapperState = new ModalState();

	const itemState = getItemState();
	const toastState = getToastState();

	function onclickAddFile(e: MouseEvent) {
		e.stopPropagation();
		if (!input) return;
		input.click();
	}

	async function handleFileChange() {
		if (!input || !input.files) return;

		const tid = toastState.loading('Uploading file...');

		try {
			const file = input.files[0];

			const err = validateFile(file);
			if (err) {
				toastState.error(err);
				return;
			}

			const uploadUrl = await itemState.generatePresignedUrl(itemId, property.id, file.name);
			const response = await uploadFileToUrl(uploadUrl, file);

			if (!response.ok) {
				toastState.error();
				return;
			}

			await itemState.updPropertyRef(itemId, {
				id: property.id,
				value: joinFilesName(files, extractFilenameFromUrl(uploadUrl))
			});
		} catch (_) {
			toastState.error();
		} finally {
			toastState.remove(tid);
		}
	}

	async function onclickDownload(e: MouseEvent) {
		e.stopPropagation();
		if (!selected) return;
		const tid = toastState.loading('Downloading file...');

		try {
			const downloadUrl = await itemState.getDownloadUrl(itemId, property.id, selected);

			const link = document.createElement('a');
			link.href = downloadUrl;
			link.download = selected;
			link.style.display = 'none';
			document.body.appendChild(link);
			link.click();

			document.body.removeChild(link);
		} catch (_) {
			toastState.error();
		} finally {
			toastState.remove(tid);
		}
	}

	async function onclickDelete(e: MouseEvent) {
		e.stopPropagation();
		if (!selected) return;
		const tid = toastState.loading('Deleting file...');

		try {
			await itemState.deleteFile(itemId, property.id, selected);
			const result = files.filter((f) => f !== selected).join(DEFAULT_STRING_DELIMITER);
			await itemState.updPropertyRef(itemId, { id: property.id, value: result });

			selected = null;
		} catch (_) {
			toastState.error();
		} finally {
			toastState.remove(tid);
		}
	}

	function selectFile(e: MouseEvent, file: string) {
		e.stopPropagation();
		selected = file;
	}

	function onclickBack(e: MouseEvent) {
		e.stopPropagation();
		selected = null;
	}

	function onclickFileInput(e: MouseEvent) {
		e.stopPropagation();
	}

	$effect(() => {
		if (!wrapperState.isOpen) selected = null;
	});
</script>

<AdaptiveWrapper
	{id}
	sameWidth
	bind:open={wrapperState.isOpen}
	floatingAlign="start"
	triggerClass={tm(
		buttonVariants({
			theme: 'ghost',
			variant: 'menu',
			class: tm('overflow-hidden', buttonClass)
		})
	)}
>
	{#snippet trigger()}
		{@const filesToRender = files.slice(0, MAX_VISIBLE_FILES)}
		{@const truncateLength = Math.floor(MAX_FILE_NAME_OVERVIEW_LENGTH / filesToRender.length)}
		{#each filesToRender as file (file)}
			<Badge>
				{@render icon(file)}
				<span class="overflow-hidden whitespace-nowrap text-ellipsis">
					{truncateTextMiddle(file, truncateLength)}
				</span>
			</Badge>
		{/each}

		{#if files.length > 3}
			<Badge>+{files.length - 3} More</Badge>
		{/if}
	{/snippet}

	<p class="md:sr-only block font-semibold text-sm text-center px-0 py-1 select-none">
		{property.name}
	</p>

	<div class="flex flex-col">
		{@render content()}
	</div>
</AdaptiveWrapper>

{#snippet content()}
	{#if selected}
		<div class="w-full flex items-start gap-x-1">
			<Button theme="ghost" variant="cicon" onclick={onclickBack}>
				<ChevronLeft />
			</Button>
			<span class="grow pr-4 py-1 font-semibold text-sm text-center md:text-left">
				{selected}
			</span>
		</div>
		<HSeparator />
		<Button theme="ghost" variant="menu" onclick={onclickDownload}>
			<Download />
			<span> Download </span>
		</Button>
		<Button theme="danger" variant="menu" onclick={onclickDelete}>
			<Trash />
			<span> Delete </span>
		</Button>
	{:else}
		{#if value}
			{#each files as file (file)}
				<Button theme="ghost" variant="menu" onclick={(e) => selectFile(e, file)}>
					{@render icon(file)}
					<span class="grow text-start overflow-hidden whitespace-nowrap text-ellipsis">
						{file}
					</span>
				</Button>
			{/each}
			<HSeparator />
		{/if}

		<input
			bind:this={input}
			onchange={handleFileChange}
			onclick={onclickFileInput}
			accept={[...ALLOWED_IMAGES_TYPES, ...ALLOWED_ATTACHMENT_TYPES].join(',')}
			type="file"
			name="file"
			class="hidden"
		/>
		<Button
			theme="ghost"
			variant="menu"
			onclick={onclickAddFile}
			disabled={files.length >= MAX_PROPERTY_FILE_COUNT}
		>
			<Plus />
			<span>
				Add File {files.length >= MAX_PROPERTY_FILE_COUNT ? ' (Max file attachments reached)' : ''}
			</span>
		</Button>
	{/if}
{/snippet}

{#snippet icon(filename: string)}
	{@const Icon = FILE_ICONS[getIconKey(filename)]}
	<Icon class="size-4 shrink-0" aria-level="File type icon" />
{/snippet}
