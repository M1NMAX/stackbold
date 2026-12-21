import type { RouterInputs } from '$lib/trpc/router';
import { trpc } from '$lib/trpc/client';
import { getContext, setContext } from 'svelte';
import { goto } from '$app/navigation';
import { getToastState } from '$lib/states';
import type { CollectionWithViews } from '$lib/types';
import {
	DEFAULT_COLLECTION_ICON,
	DEFAULT_COLLECTION_SHORT_VIEW_ID,
	DEFAULT_EDITOR_CONTENT
} from '$lib/constant/index.js';
import { getTRPCErrorMsg } from '$lib/utils/index.js';

export class CollectionState {
	#toastState = getToastState();
	collections = $state<CollectionWithViews[]>([]);

	constructor(collections: CollectionWithViews[]) {
		this.collections = collections;
	}

	getCollection(id: string) {
		return this.collections.find((collection) => collection.id === id);
	}

	#updCollection(id: string, collection: CollectionWithViews) {
		this.collections = this.collections.map((c) => (c.id !== id ? c : collection));
	}

	#removeCollection(id: string) {
		this.collections = this.collections.filter((collection) => collection.id !== id);
	}

	async createCollection(args: RouterInputs['collections']['create'], autodirect: boolean = false) {
		const tmpId = crypto.randomUUID();

		try {
			this.collections.push({
				id: tmpId,
				ownerId: tmpId,
				name: args.name,
				groupId: args.groupId || null,
				createdAt: new Date(),
				updatedAt: new Date(),
				accessedAt: new Date(),
				icon: args.icon || DEFAULT_COLLECTION_ICON,
				groupItemsByViews: args.groupItemsByViews || false,
				isTaskModeEnabled: args.isTaskModeEnabled || false,
				description: args.description || '',
				isPinned: args.isPinned || true,
				isTemplate: false,
				templateUsageCount: 0,
				templateCategory: null,
				views: [],
				_count: { items: 0 },
				content: DEFAULT_EDITOR_CONTENT
			});

			const result = await trpc().collections.create.mutate({ ...args });
			this.#updCollection(tmpId, result);

			const url = `/collections/${result.id}?view=${DEFAULT_COLLECTION_SHORT_VIEW_ID}`;

			if (autodirect) {
				await goto(url);
			} else {
				this.#toastState.action({
					message: 'New collection created',
					action: {
						label: 'Go',
						onclick: () => goto(url)
					}
				});
			}
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
			this.#removeCollection(tmpId);
		}
	}

	async duplicateCollection(id: string) {
		const target = this.getCollection(id);

		if (!target) {
			this.#toastState.error();
			return;
		}

		try {
			const result = await trpc().collections.duplicate.mutate(id);
			this.collections.push({ ...result });

			this.#toastState.action({
				message: `Collection [${target.name}] duplicated successfully`,
				action: {
					label: 'Go',
					onclick: () => goto(`/collections/${result.id}`)
				}
			});
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async updCollection(args: RouterInputs['collections']['update']) {
		const { id, ...rest } = args;
		const target = this.getCollection(id);
		if (!target) {
			this.#toastState.error();
			return;
		}

		try {
			this.#updCollection(id, { ...target, ...rest });
			await trpc().collections.update.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
			this.#updCollection(id, target);
		}
	}

	async deleteCollection(id: string, active: boolean = false) {
		const target = this.getCollection(id);
		if (!target) {
			this.#toastState.error();
			return;
		}

		try {
			this.#removeCollection(id);
			await trpc().collections.delete.mutate(id);
			localStorage.removeItem(`collection-${id}-view`);

			if (!active) return;
			if (history.length === 1) history.replaceState(null, '', '/collections');
			else history.back();
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
			this.collections.push({ ...target });
		}
	}

	async refresh() {
		try {
			this.collections = await trpc().collections.list.query();
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async saveContent(args: RouterInputs['collections']['saveContent']) {
		try {
			await trpc().collections.saveContent.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async getAttachmentUploadUrl(args: RouterInputs['collections']['attachmentUploadUrl']) {
		try {
			return await trpc().collections.attachmentUploadUrl.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}

		return null;
	}

	async confirmAttachment(args: RouterInputs['collections']['confirmAttachment']) {
		try {
			return await trpc().collections.confirmAttachment.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
		return null;
	}

	async getAttachmentDownloadUrl(args: RouterInputs['collections']['downloadAttachment']) {
		try {
			return await trpc().collections.downloadAttachment.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
		return null;
	}

	async orphanAttachment(args: RouterInputs['collections']['orphanAttachment']) {
		try {
			await trpc().collections.orphanAttachment.mutate({ ...args });
		} catch (error) {
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}
}

const COLLECTION_STATE_CTX_KEY = Symbol('COLLECTION_STATE_CTX_KEY');

export function setCollectionState(collections: () => CollectionWithViews[]) {
	return setContext(COLLECTION_STATE_CTX_KEY, new CollectionState(collections()));
}

export function getCollectionState() {
	return getContext<ReturnType<typeof setCollectionState>>(COLLECTION_STATE_CTX_KEY);
}
