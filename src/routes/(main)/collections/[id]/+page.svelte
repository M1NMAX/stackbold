<script lang="ts">
	import Layout from '@lucide/svelte/icons/layout-dashboard';
	import FileMinus from '@lucide/svelte/icons/file-minus';
	import FolderMinus from '@lucide/svelte/icons/folder-minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { Items, getItemState } from '$lib/components/item/index.js';
	import debounce from 'debounce';
	import { goto, preloadData, pushState } from '$app/navigation';
	import type { RouterInputs } from '$lib/trpc/router';
	import { tm, noCheck, uploadFileToUrl, extractFilenameFromUrl } from '$lib/utils/index.js';
	import {
		Button,
		ExpandableSearchInput,
		IconPicker,
		Shortcut,
		Tooltip,
		VSelector
	} from '$lib/components/base/index.js';
	import { PageContainer, PageFooter } from '$lib/components/page/index.js';
	import { page } from '$app/state';
	import {
		COLLECTION_PAGE_PANEL_CTX_KEY,
		DEBOUNCE_INTERVAL,
		MAX_COLLECTION_NAME_LENGTH,
		SCREEN_LG_MEDIA_QUERY
	} from '$lib/constant/index.js';
	import { CollectionMenu, getCollectionState } from '$lib/components/collection/index.js';
	import { getToastState, ModalState } from '$lib/states/index.js';
	import ItemPage from './item/[itemid=id]/+page.svelte';
	import StructurePage from './structure/+page.svelte';
	import { getContext, onMount, tick } from 'svelte';
	import { escapeKeydown } from '$lib/actions/index.js';
	import { editorContentSchema, getNameSchema } from '$lib/schema';
	import { MediaQuery } from 'svelte/reactivity';
	import { ViewSettingsMenu, getViewState } from '$lib/components/view/index.js';
	import { Editor, ITEM_NODE_NAME } from '$lib/components/editor/index.js';
	import type { EditorContent } from '$lib/types';

	type PanelContentType = 'item' | 'structure' | null;

	let { data } = $props();

	const collectionState = getCollectionState();
	const viewState = getViewState();
	const itemState = getItemState();
	const toastState = getToastState();

	const collection = $derived(collectionState.getCollection(data.cid)!);
	const view = $derived(viewState.getViewByShortId(viewState.viewShortId)!);
	const isEmpty = $derived(isCollectionEmpty());

	let scrollTop = $state(0);
	let search = $state('');

	let items = $derived.by(() => {
		const searchTerm = search.toLowerCase() || '';
		return [...itemState.items].filter((item) => item.name.toLowerCase().includes(searchTerm));
	});

	let itemName = $state('');
	let renameCollectionError = $state<string | null>(null);

	let isNewItemInputVisible = $state(false);

	let panelContentType = $state<PanelContentType>(null);
	const panelState = getContext<ModalState>(COLLECTION_PAGE_PANEL_CTX_KEY);

	const isLargeScreen = new MediaQuery(SCREEN_LG_MEDIA_QUERY, false);

	async function updCollection(args: Omit<RouterInputs['collections']['update'], 'id'>) {
		await collectionState.updCollection({ ...args, id: collection.id });
	}
	const updCollectionDebounced = debounce(updCollection, DEBOUNCE_INTERVAL);

	async function handleOnInputCollectionName(e: Event) {
		const targetEl = e.target as HTMLInputElement;

		const parseResult = getNameSchema({
			label: 'Collection name',
			max: MAX_COLLECTION_NAME_LENGTH
		}).safeParse(targetEl.value);

		if (!parseResult.success) {
			renameCollectionError = parseResult.error.issues[0].message;
			return;
		}
		renameCollectionError = null;

		updCollectionDebounced({ name: targetEl.value });
	}

	async function handleCreateItem(e: SubmitEvent) {
		e.preventDefault();
		if (itemName.trim() === '') return;

		const id = await itemState.createItem({
			name: itemName,
			collectionId: collection.id
		});

		if (!id) return;
		collection.content = appendItemToCollectionContent(id);
		saveContentDebounced({ content: collection.content as EditorContent });

		itemName = '';
	}

	async function onClickOpenStructure() {
		if (panelState.isOpen) history.back();

		const url = `/collections/${collection.id}/structure`;
		if (!isLargeScreen.current) {
			goto(url);
			return;
		}

		const result = await preloadData(url);
		if (result.type === 'loaded' && result.status === 200) {
			pushState(url, { cid: result.data.cid, insidePanel: true });
			panelContentType = 'structure';
			if (!panelState.isOpen) panelState.open();
		} else {
			goto(url);
		}
	}

	async function clickItem(id: string) {
		if (panelState.isOpen) history.back();
		itemState.active = id;
		const url = `/collections/${collection.id}/item/${id}`;
		if (!isLargeScreen.current) {
			await goto(url);
			return;
		}

		const result = await preloadData(url);
		if (result.type === 'loaded' && result.status === 200) {
			pushState(url, { itemId: result.data.itemId, item: result.data.item, insidePanel: true });
			panelContentType = 'item';
			if (!panelState.isOpen) panelState.open();
		} else {
			await goto(url);
		}
	}

	async function onClickCreateItemAdvance() {
		const id = await itemState.createItem({
			name: '',
			collectionId: collection.id
		});
		if (!id) return;
		await clickItem(id);
	}

	// View
	const VIEW_STORAGE_KEY = $derived(`collection-${collection.id}-view`);
	async function onViewChange(value: string) {
		const viewShortId = +value;

		if (panelState.isOpen) {
			await new Promise<void>((resolve) => {
				const handleNavigation = () => {
					window.removeEventListener('popstate', handleNavigation);
					resolve();
				};
				window.addEventListener('popstate', handleNavigation);
				panelState.close();
				history.back();
			});
		}

		localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify(viewShortId));

		const url = new URL(page.url);
		url.searchParams.set('view', value);
		await goto(url, { noScroll: true, keepFocus: true });

		await itemState.refresh(viewShortId);
		viewState.viewShortId = viewShortId;
		itemState.viewShortId = viewShortId;
	}

	async function onModeChange(itemsOnly: boolean) {
		let content: EditorContent | undefined = undefined;

		if (itemsOnly) {
			await itemState.refresh(viewState.viewShortId);
			content = editorContentSchema.parse(collection.content);
		}

		await collectionState.updCollection({
			id: collection.id,
			itemsOnly,
			...(content !== undefined && { content })
		});
	}

	//Editor
	async function handleEditorCreateItem() {
		return await itemState.createItem({ name: '', collectionId: collection.id });
	}

	async function handleEditorDeleteItem(id: string) {
		return await itemState.deleteItem(id);
	}

	async function saveContent(args: Omit<RouterInputs['collections']['saveContent'], 'id'>) {
		await collectionState.saveContent({ ...args, id: collection.id });
	}

	const saveContentDebounced = debounce(saveContent, DEBOUNCE_INTERVAL);

	async function handleEditorUploadAttachment(file: File) {
		const uploadUrl = await collectionState.getAttachmentUploadUrl({
			collectionId: collection.id,
			filename: file.name
		});

		if (!uploadUrl) return null;

		const response = await uploadFileToUrl(uploadUrl, file);
		if (!response.ok) return null;

		return collectionState.confirmAttachment({
			collectionId: collection.id,
			filename: file.name,
			mimeType: file.type,
			size: file.size,
			key: extractFilenameFromUrl(uploadUrl)
		});
	}

	async function handleEditorDownloadAttachment(key: string) {
		if (!key || key.trim() === '') return;
		const tid = toastState.loading('Downloading attachment...');

		try {
			const response = await collectionState.getAttachmentDownloadUrl({
				collectionId: collection.id,
				key
			});

			if (!response) return;
			const link = document.createElement('a');
			link.href = response.url;
			link.download = response.filename;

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

	async function handleEditorDeleteAttachment(key: string) {
		if (!key || key.trim() === '') return;
		await collectionState.orphanAttachment({ key, collectionId: collection.id });
	}

	function handleEditorError(err: string) {
		toastState.error(err);
	}

	function appendItemToCollectionContent(id: string) {
		const base = editorContentSchema.parse(collection.content);
		const content = [...(base.content ?? [])];

		const last = content.at(-1);
		if (last?.type === 'paragraph' && !last.content?.length) content.pop();

		content.push({ type: ITEM_NODE_NAME, attrs: { id } });
		return { ...base, content };
	}

	function isCollectionEmpty() {
		return itemState.items.length === 0 && viewState.views.every((v) => v.filters.length === 0);
	}

	function shouldCleanNewItemInput() {
		if (itemName.trim() !== '') return;
		isNewItemInputVisible = false;
	}

	$effect(() => {
		data.cid;
		search = '';
	});

	$effect(() => {
		if (!isNewItemInputVisible) return;

		const inputEl = document.getElementById('new-item-name') as HTMLInputElement;
		tick().then(() => inputEl.focus());
	});

	onMount(() => {
		function handleKeydown(e: KeyboardEvent) {
			if (e.altKey && e.key === 'n') {
				e.preventDefault();
				isNewItemInputVisible = true;
			} else if (e.ctrlKey && e.altKey && e.key === 'm') {
				e.preventDefault();
				onClickCreateItemAdvance();
			}
		}

		document.addEventListener('keydown', handleKeydown);
		return () => {
			document.removeEventListener('keydown', handleKeydown);
		};
	});
</script>

<PageContainer
	initialHeading={false}
	icon={collection.icon}
	title={collection ? collection.name : ''}
	class={tm(panelState.isOpen && 'w-0 md:w-1/2')}
	contentClass={tm(collection.itemsOnly ? 'md:px-6' : '@container overflow-x-clip px-0 md:px-0')}
>
	{#snippet topActions()}
		<div class="flex justify-end items-center gap-x-1.5">
			<Button
				id={`collection-${collection.id}-struct-btn`}
				theme="secondary"
				variant="icon"
				onclick={() => onClickOpenStructure()}
			>
				<Layout />
			</Button>
			<Tooltip triggerBy={`collection-${collection.id}-struct-btn`} align="end" placement="bottom">
				Collection structure
			</Tooltip>
			<CollectionMenu {collection} {onModeChange} />
		</div>
	{/snippet}

	<div
		class={tm(
			'w-full flex items-center gap-x-2 mb-2',
			collection.itemsOnly ? '' : 'max-w-3xl mx-auto px-2 mouse:@xl:px-16'
		)}
	>
		<IconPicker name={collection.icon} onIconChange={(icon) => updCollection({ icon })} />
		<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
		<input
			role="heading"
			aria-level="1"
			value={collection.name}
			type="text"
			maxlength={MAX_COLLECTION_NAME_LENGTH}
			oninput={handleOnInputCollectionName}
			class="grow font-semibold text-2xl md:text-3xl focus:outline-none bg-transparent"
		/>
	</div>

	{#if renameCollectionError}
		<span class="text-primary"> {renameCollectionError}</span>
	{/if}

	{#if !collection.itemsOnly}
		{#key collection.id}
			<Editor
				content={editorContentSchema.parse(collection.content)}
				onUpdate={(content) => saveContentDebounced({ content: content as EditorContent })}
				onUploadFile={handleEditorUploadAttachment}
				onDownloadFile={handleEditorDownloadAttachment}
				onDeleteFile={handleEditorDeleteAttachment}
				deleteItem={handleEditorDeleteItem}
				createItem={handleEditorCreateItem}
				onClickItem={(id) => clickItem(id)}
				onError={handleEditorError}
			/>
		{/key}
	{:else}
		<div class="flex justify-between gap-x-1 lg:gap-x-1.5 mb-0.5">
			<VSelector
				title="Views"
				value={view.shortId.toString()}
				options={viewState.views.map((v) => ({
					id: v.shortId.toString(),
					icon: v.type,
					label: v.name
				}))}
				onchange={onViewChange}
			/>

			<div class="flex items-center gap-x-1 lg:gap-x-1.5">
				<ExpandableSearchInput placeholder="Find item" bind:value={search} />
				<ViewSettingsMenu {view} />
			</div>
		</div>

		{#if isEmpty || items.length === 0}
			{@render noItem()}
		{:else}
			<Items
				{view}
				{items}
				scrollTop={isLargeScreen.current ? scrollTop : 0}
				clickOpenItem={(id) => clickItem(id)}
				isTaskModeEnabled={collection.isTaskModeEnabled}
			/>
		{/if}
	{/if}
	{#snippet footer()}
		{#if collection.itemsOnly}
			<PageFooter class="flex">
				{#if isNewItemInputVisible}
					<form onsubmit={handleCreateItem} class="relative w-full">
						<div class="input-left-icon">
							<Plus />
						</div>
						<label for="new-item-name" class="sr-only"> Item name</label>
						<input
							bind:value={itemName}
							use:escapeKeydown
							id="new-item-name"
							name="new-item-name"
							placeholder="New item"
							autocomplete="off"
							class="input secondary icon-left !h-10 lg:!h-9"
							onfocusout={() => shouldCleanNewItemInput()}
							onescapekey={() => shouldCleanNewItemInput()}
						/>
					</form>
				{:else}
					<Button
						theme="secondary"
						class="h-10 lg:h-9 grow justify-between text-left text-muted-foreground"
						onclick={() => (isNewItemInputVisible = true)}
					>
						<Plus />
						<span class="grow"> New item </span>
						<Shortcut class="hidden lg:inline-flex">
							<span>Alt</span>
							<span>N</span>
						</Shortcut>
					</Button>
				{/if}
			</PageFooter>
		{/if}
	{/snippet}
</PageContainer>

<!-- Sliding panel -->
<aside
	class={tm(
		'h-full flex flex-col space-y-2 overflow-hidden',
		'rounded-md bg-card text-card-foreground transition-all duration-300',
		panelState.isOpen ? 'w-full md:w-2/6 ml-1.5' : 'w-0'
	)}
>
	{#if panelContentType === 'item' && page.state.itemId}
		<ItemPage data={noCheck(page.state)} />
	{:else if panelContentType === 'structure' && page.state.cid}
		<StructurePage data={noCheck(page.state)} />
	{/if}
</aside>

{#snippet noItem()}
	{@const Icon = isEmpty ? FolderMinus : FileMinus}
	{@const text = isEmpty ? 'This collection has no item' : 'There is item to be presented'}

	<div class="h-full flex flex-col justify-center items-center">
		<Icon class="size-12" />
		<span class="text-xl font-semibold"> {text}</span>
	</div>
{/snippet}
