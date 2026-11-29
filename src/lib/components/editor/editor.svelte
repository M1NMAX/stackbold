<script lang="ts">
	import { onMount, onDestroy, mount, unmount, getAllContexts } from 'svelte';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Plus from '@lucide/svelte/icons/plus';
	import { Editor, type JSONContent } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Placeholder from '@tiptap/extension-placeholder';
	import Typography from '@tiptap/extension-typography';
	import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
	import FileHandler from '@tiptap/extension-file-handler';
	import DragHandle from '@tiptap/extension-drag-handle';
	import { createLowlight, common } from 'lowlight';
	import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
	import { NodeSelection } from '@tiptap/pm/state';
	import tippy, { type Instance as TippyInstance } from 'tippy.js';
	import { CommandMenu, Toolbar } from './index.js';
	import {
		Attachment,
		ImageWithDelete,
		ItemEmbedNode,
		createCommandsExtension,
		isCommandItemActiveForNode,
		type CommandItem,
		type CommandRenderFactory,
		createCommandList,
		type UploadResult,
		ITEM_NODE_NAME,
		buildPruneTr
	} from './extensions/index.js';
	import { getItemState } from '$lib/components/item/index.js';
	import { ALLOWED_ATTACHMENT_TYPES, ALLOWED_IMAGES_TYPES } from '$lib/constant/index.js';
	import { validateFile, isImage } from '$lib/utils/index.js';

	type CommandMenuProps = {
		items: CommandItem[];
		selectedIndex: number;
		onSelect: (item: CommandItem) => void;
		onMouseEnter: (index: number) => void;
		isItemActive?: (item: CommandItem) => boolean;
	};

	type MenuOpenOptions = {
		anchorEl?: Element;
		items: CommandItem[];
		getReferenceClientRect: () => DOMRect;
		isItemActive?: (item: CommandItem) => boolean;
		onSelect: (item: CommandItem) => void;
		onShow?: () => void;
		onHidden?: () => void;
		alignLeft?: boolean;
	};

	type Props = {
		content?: string | JSONContent;
		onUpdate: (content: JSONContent) => void;
		onUploadFile: (file: File) => Promise<UploadResult | null>;
		onDownloadFile: (key: string) => void;
		onDeleteFile: (key: string) => void;
		createItem: () => Promise<string | null>;
		onClickItem: (id: string) => void;
	};

	let {
		content = $bindable(''),
		onUpdate,
		onUploadFile,
		onDownloadFile,
		onDeleteFile,
		createItem,
		onClickItem
	}: Props = $props();

	const context = getAllContexts();
	const itemState = getItemState();

	const HANDLE_SIZE_PX = 24;
	const HANDLE_GAP_PX = 10;
	const PLACEHOLDER = "Write, type '/' for commands…";
	const COMMANDS = createCommandList((() => onUploadFile)(), (() => createItem)());
	const lowlight = createLowlight(common);

	let version = $state(0);
	let editor = $state<Editor | null>(null);
	let editorEl: HTMLDivElement;
	let placedIds = $state(new Set<string>());
	let dragHandleEl: HTMLElement | null = null;

	let toolbarFloatEl = $state<HTMLDivElement | null>(null);
	let toolbarTippy: TippyInstance | null = null;
	let toolbarIsEditingLink = $state(false);
	let toolbarResetToken = $state(0);

	type MenuController = ReturnType<typeof createMenuController>;

	let slashMenu: MenuController;
	let blockMenu: MenuController;

	let blockMenuNode: ProseMirrorNode | null = null;
	let blockMenuPosition: number | null = null;

	function createMenuController() {
		let tippyInstance: TippyInstance | null = null;
		let instance: ReturnType<typeof mount> | null = null;
		let props = $state<CommandMenuProps | null>(null);
		let hiddenCb: (() => void) | null = null;
		let currentOnSelect: ((item: CommandItem) => void) | null = null;

		function destroy() {
			if (tippyInstance) {
				const t = tippyInstance;
				tippyInstance = null;
				t.destroy();
			}
			if (instance) {
				unmount(instance);
				instance = null;
			}
			props = null;
			hiddenCb = null;
			currentOnSelect = null;
		}

		function moveSelection(delta: number) {
			if (!props) return;
			const count = props.items.length || 1;
			props.selectedIndex = (props.selectedIndex + delta + count) % count;
		}

		function selectCurrent() {
			if (!props) return;
			const item = props.items[props.selectedIndex];
			if (item) props.onSelect(item);
		}

		return {
			get isOpen() {
				return props !== null;
			},

			open(opts: MenuOpenOptions) {
				destroy();

				hiddenCb = opts.onHidden ?? null;
				currentOnSelect = opts.onSelect;

				props = {
					items: opts.items,
					selectedIndex: 0,
					onSelect: (item: CommandItem) => {
						currentOnSelect?.(item);
						tippyInstance?.hide();
					},
					onMouseEnter: (index: number) => {
						if (props) props.selectedIndex = index;
					},
					...(opts.isItemActive ? { isItemActive: opts.isItemActive } : {})
				};

				const el = document.createElement('div');
				instance = mount(CommandMenu, { target: el, props });

				tippyInstance = tippy(opts.anchorEl ?? document.body, {
					getReferenceClientRect: opts.getReferenceClientRect,
					appendTo: () => document.body,
					content: el,
					showOnCreate: true,
					interactive: true,
					arrow: false,
					trigger: 'manual',
					placement: opts.alignLeft ? 'left' : 'bottom-start',
					onShow: () => opts.onShow?.(),
					onHidden: () => {
						const cb = hiddenCb;
						destroy();
						cb?.();
					}
				});
			},

			updateItems(items: CommandItem[]) {
				if (props) {
					props.items = items;
					props.selectedIndex = 0;
				}
			},

			updateOnSelect(onSelect: (item: CommandItem) => void) {
				currentOnSelect = onSelect;
			},

			updateReference(getReferenceClientRect: () => DOMRect) {
				tippyInstance?.setProps({ getReferenceClientRect });
			},

			handleKeyDown(event: KeyboardEvent) {
				if (!props) return false;

				if (event.key === 'Escape' || event.key === 'Tab') {
					tippyInstance?.hide();
					return true;
				}
				if (event.key === 'ArrowDown') {
					moveSelection(1);
					return true;
				}
				if (event.key === 'ArrowUp') {
					moveSelection(-1);
					return true;
				}
				if (event.key === 'Enter') {
					selectCurrent();
					tippyInstance?.hide();
					return true;
				}
				return false;
			},

			hide() {
				tippyInstance?.hide();
			},

			destroy
		};
	}

	function buildCommandRenderer(): CommandRenderFactory {
		return () => {
			return {
				onStart(props) {
					slashMenu.open({
						items: props.items,
						getReferenceClientRect: () => props.clientRect?.() ?? new DOMRect(),
						onSelect: (item) => props.command(item)
					});
				},

				onUpdate(props) {
					slashMenu.updateItems(props.items);
					slashMenu.updateReference(() => props.clientRect?.() ?? new DOMRect());
					slashMenu.updateOnSelect((item) => props.command(item));
				},

				onKeyDown({ event }) {
					return slashMenu.handleKeyDown(event);
				},

				onExit() {
					slashMenu.destroy();
				}
			};
		};
	}

	function handleBlockMenuKeyDown(e: KeyboardEvent) {
		if (blockMenu.handleKeyDown(e)) {
			e.preventDefault();
		}
	}

	function openBlockMenu(handleEl: HTMLElement, currEditor: Editor) {
		if (!blockMenuNode || blockMenuPosition === null) return;
		const pos = blockMenuPosition;

		currEditor.chain().focus().setNodeSelection(pos).run();

		blockMenu.open({
			anchorEl: handleEl,
			items: COMMANDS,
			alignLeft: true,
			getReferenceClientRect: () => handleEl.getBoundingClientRect(),
			isItemActive: (item) => isCommandItemActiveForNode(item, currEditor, pos),
			onSelect: (item) => {
				currEditor.chain().focus().setNodeSelection(pos).run();
				item.command(currEditor);
			},
			onShow: () => {
				currEditor.commands.lockDragHandle();
				document.addEventListener('keydown', handleBlockMenuKeyDown, true);
			},
			onHidden: () => {
				currEditor.commands.unlockDragHandle();
				document.removeEventListener('keydown', handleBlockMenuKeyDown, true);
			}
		});
	}

	function findNodePosition(target: ProseMirrorNode) {
		if (!editor) return null;

		let result: number | null = null;
		editor.state.doc.descendants((node, position) => {
			if (result !== null) return false;
			if (node === target) {
				result = position;
				return false;
			}
		});
		return result;
	}

	function getDragHandleVirtualElement() {
		if (!editor || blockMenuPosition === null) return null;

		const dom = editor.view.nodeDOM(blockMenuPosition);
		if (!(dom instanceof HTMLElement)) return null;

		const rect = dom.getBoundingClientRect();
		const lineHeight = parseFloat(getComputedStyle(dom).lineHeight) || HANDLE_SIZE_PX;
		const offsetY = Math.max(0, (lineHeight - HANDLE_SIZE_PX) / 2);
		const listExtra = dom.tagName === 'LI' ? 24 : 0;

		return {
			getBoundingClientRect: () =>
				new DOMRect(rect.left - HANDLE_GAP_PX - listExtra, rect.top + offsetY, 1, HANDLE_SIZE_PX)
		};
	}

	function insertBlockBelow() {
		if (!editor || !blockMenuNode || blockMenuPosition === null) return;
		const after = blockMenuPosition + blockMenuNode.nodeSize;

		editor
			.chain()
			.focus()
			.insertContentAt(after, { type: 'paragraph' })
			.setTextSelection(after + 1)
			.insertContent('/')
			.run();
	}

	function createHandleBtn(args: {
		label: string;
		icon: typeof GripVertical;
		onclick: (btn: HTMLButtonElement) => void;
	}) {
		const btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'drag-handle-btn';
		btn.title = args.label;
		btn.setAttribute('aria-label', args.label);
		mount(args.icon, {
			target: btn,
			props: { size: 18, strokeWidth: 1.75, color: 'currentColor' }
		});

		btn.addEventListener('click', (e) => {
			e.stopPropagation();
			args.onclick(btn);
		});

		return btn;
	}

	async function handleFileDropOrPaste(file: File, currEditor: Editor, pos: number | null = null) {
		const err = validateFile(file);
		if (err) {
			//TODO: show error
			return;
		}

		const isImg = isImage(file);

		try {
			const result = await onUploadFile(file);
			if (!result) return;

			const at = pos ?? currEditor.state.selection.anchor;
			const content = isImg
				? { type: 'image', attrs: { src: result.url, alt: result.filename } }
				: { type: 'attachment', attrs: result };

			currEditor.chain().focus().insertContentAt(at, content).run();
		} catch (e) {
			//TODO: Show error;
		}
	}

	function updateToolbar() {
		if (!editor) return;

		const { selection } = editor.state;

		if (selection.empty || selection instanceof NodeSelection) {
			closeToolbar();
			return;
		}

		const { ranges } = selection;
		const fromPosition = Math.min(...ranges.map((r) => r.$from.pos));
		const toPosition = Math.max(...ranges.map((r) => r.$to.pos));
		const startCoords = editor.view.coordsAtPos(fromPosition);
		const endCoords = editor.view.coordsAtPos(toPosition);

		const rect = new DOMRect(
			Math.min(startCoords.left, endCoords.left),
			Math.min(startCoords.top, endCoords.top),
			Math.abs(endCoords.right - startCoords.left),
			Math.max(startCoords.bottom, endCoords.bottom) - Math.min(startCoords.top, endCoords.top)
		);

		toolbarTippy?.setProps({ getReferenceClientRect: () => rect });
		toolbarTippy?.show();
	}

	function focusIsInsideToolbar() {
		const active = document.activeElement;
		if (!active) return false;
		return toolbarFloatEl?.contains(active) || toolbarTippy?.popper?.contains(active);
	}

	function closeToolbar() {
		toolbarResetToken++;
		toolbarTippy?.hide();
	}

	function collectIds(root: ProseMirrorNode) {
		const ids = new Set<string>();
		root.descendants((n) => {
			if (n.type.name === ITEM_NODE_NAME) ids.add(n.attrs.id);
		});

		return ids;
	}

	onMount(() => {
		slashMenu = createMenuController();
		blockMenu = createMenuController();

		const commandRenderer = buildCommandRenderer();

		editor = new Editor({
			element: editorEl,
			extensions: [
				StarterKit.configure({
					codeBlock: false,
					link: { openOnClick: false, enableClickSelection: true },
					dropcursor: { color: '#e11d48', width: 3 }
				}),
				Placeholder.configure({
					placeholder: ({ node }) => {
						if (node.type.name === 'heading') return 'Heading…';
						return PLACEHOLDER;
					}
				}),
				Typography,
				CodeBlockLowlight.configure({ lowlight }),
				Attachment.configure({ onDownload: onDownloadFile, onDelete: onDeleteFile }),
				ImageWithDelete.configure({
					allowBase64: true,
					onDownload: onDownloadFile,
					onDelete: onDeleteFile
				}),
				FileHandler.configure({
					allowedMimeTypes: [...ALLOWED_IMAGES_TYPES, ...ALLOWED_ATTACHMENT_TYPES],
					onDrop: (currentEditor, files, pos) => {
						files.forEach((file) => handleFileDropOrPaste(file, currentEditor, pos));
					},
					onPaste: (currentEditor, files, htmlContent) => {
						files.forEach((file) => {
							if (htmlContent) return false;
							handleFileDropOrPaste(file, currentEditor);
						});
					}
				}),

				ItemEmbedNode.configure({ context, onClickItem, createItem }),
				createCommandsExtension(commandRenderer, COMMANDS),
				DragHandle.configure({
					nested: true,
					getReferencedVirtualElement: getDragHandleVirtualElement,

					onNodeChange: ({ node }) => {
						blockMenuNode = node;
						blockMenuPosition = node ? findNodePosition(node) : null;
						if (dragHandleEl) dragHandleEl.dataset.active = node ? 'true' : 'false';
					},

					render: () => {
						const el = document.createElement('div');
						el.classList.add('drag-handle');
						el.dataset.active = 'false';
						dragHandleEl = el;

						el.append(
							createHandleBtn({
								label: 'Click to add block bellow',
								icon: Plus,
								onclick: () => insertBlockBelow()
							}),

							createHandleBtn({
								label: 'Drag to move · Click for menu',
								icon: GripVertical,
								onclick: (btn) => {
									if (editor) openBlockMenu(btn, editor);
								}
							})
						);

						return el;
					}
				})
			],
			content,
			onTransaction: ({ editor, transaction }) => {
				version++;
				updateToolbar();
				if (transaction.docChanged) placedIds = collectIds(editor.state.doc);
			},
			onUpdate: ({ editor }) => {
				onUpdate?.(editor.getJSON());
			}
		});

		placedIds = collectIds(editor.state.doc);

		if (toolbarFloatEl) {
			toolbarTippy = tippy(document.body, {
				content: toolbarFloatEl,
				trigger: 'manual',
				interactive: true,
				arrow: false,
				placement: 'top',
				offset: [0, 8],
				popperOptions: {
					modifiers: [
						{ name: 'flip', options: { fallbackPlacements: ['bottom'], padding: 8 } },
						{ name: 'preventOverflow', options: { padding: 8 } }
					]
				}
			});
		}
		editor.on('blur', () => {
			requestAnimationFrame(() => {
				if (toolbarIsEditingLink || focusIsInsideToolbar()) return;
				closeToolbar();
			});
		});
	});

	onDestroy(() => {
		editor?.destroy();
		slashMenu?.destroy();
		blockMenu?.destroy();
		toolbarTippy?.destroy();
	});

	$effect(() => {
		for (const id of placedIds) itemState.requestItem(id);
	});

	$effect(() => {
		if (!editor || itemState.missing.size === 0) return;
		const tr = buildPruneTr(editor.state, new Set(itemState.missing));
		if (tr) editor.view.dispatch(tr);
	});

	$effect(() => {
		const onFocus = () => itemState.revalidateTrashed(placedIds);
		window.addEventListener('focus', onFocus);
		return () => window.removeEventListener('focus', onFocus);
	});
</script>

<div class="relative w-full">
	<div bind:this={editorEl} class="editor-content"></div>

	<div bind:this={toolbarFloatEl}>
		{#if editor}
			<Toolbar
				{editor}
				{version}
				resetToken={toolbarResetToken}
				onEditingLinkChange={(editing) => {
					toolbarIsEditingLink = editing;
				}}
			/>
		{/if}
	</div>
</div>
