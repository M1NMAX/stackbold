import type { RouterInputs } from '$lib/trpc/router';
import type { Item, PropertyRef } from '@prisma/client';
import { trpc } from '$lib/trpc/client';
import { getContext, setContext } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { getToastState } from '$lib/states/index.js';
import type { Nullable } from '$lib/types.js';
import { getTRPCErrorMsg } from '$lib/utils/index.js';

export type ItemStatus = 'loading' | 'active' | 'trashed' | 'missing';

export class ItemState {
	#toastState = getToastState();

	items = $state<Item[]>([]);
	active = $state<Nullable<string>>(null);
	collectionId = $state('');
	viewShortId = $state(0);

	#cache = new SvelteMap<string, Item>();
	#loaded = new SvelteSet<string>();
	missing = new SvelteSet<string>();

	#pending = new Set<string>();
	#inFlight = new Set<string>();
	#isFlushScheduled = false;

	#generation = 0;
	#refreshToken = 0;

	constructor(items: Item[]) {
		this.#setViewItems(items);
	}

	#hydrate(item: Item) {
		this.#cache.set(item.id, item);
		this.#loaded.add(item.id);
		this.missing.delete(item.id);
	}

	#setViewItems(items: Item[]) {
		items.forEach((i) => this.#hydrate(i));
		this.items = items;
	}

	#patch(id: string, next: Item) {
		this.#cache.set(id, next);
		const idx = this.items.findIndex((i) => i.id === id);
		if (idx !== -1) this.items[idx] = next;
	}

	#upsertView(item: Item) {
		this.#hydrate(item);
		const idx = this.items.findIndex((i) => i.id === item.id);
		if (idx === -1) this.items.push(item);
		else this.items[idx] = item;
	}

	#removeFromView(id: string) {
		this.items = this.items.filter((i) => i.id !== id);
	}

	getItem(id: string) {
		return this.#cache.get(id);
	}

	statusOf(id: string): ItemStatus {
		if (this.missing.has(id)) return 'missing';
		if (!this.#loaded.has(id)) return 'loading';
		return this.#cache.get(id)?.deletedAt ? 'trashed' : 'active';
	}

	reset(collectionId: string, viewShortId: number, items: Item[]) {
		this.#generation++;
		this.#refreshToken++;
		this.#cache.clear();
		this.#loaded.clear();
		this.missing.clear();
		this.#pending.clear();
		this.#inFlight.clear();
		this.#isFlushScheduled = false;

		this.collectionId = collectionId;
		this.viewShortId = viewShortId;
		this.active = null;
		this.#setViewItems([...items]);
	}

	setViewItems(items: Item[]) {
		this.#setViewItems([...items]);
	}

	#flush = () => {
		const gen = this.#generation;
		const ids = [...this.#pending];
		this.#pending.clear();
		this.#isFlushScheduled = false;
		if (!ids.length) return;

		const CHUNK = 150;
		for (let i = 0; i < ids.length; i += CHUNK) {
			const chunk = ids.slice(i, i + CHUNK);
			chunk.forEach((id) => this.#inFlight.add(id));

			trpc()
				.items.batch.query(chunk)
				.then((response) => {
					if (gen !== this.#generation) return;

					const found = new Set(response.map((it) => it.id));
					response.forEach((it) => this.#hydrate(it));

					chunk
						.filter((id) => !found.has(id))
						.forEach((id) => {
							this.#cache.delete(id);
							this.#loaded.delete(id);
							this.missing.add(id);
						});
				})
				.catch((error) => {
					if (gen !== this.#generation) return;
					this.#toastState.error(getTRPCErrorMsg(error));
				})
				.finally(() => {
					if (gen !== this.#generation) return;
					chunk.forEach((id) => this.#inFlight.delete(id));
				});
		}
	};

	#scheduleFlush() {
		if (this.#isFlushScheduled) return;
		this.#isFlushScheduled = true;
		setTimeout(this.#flush, 0);
	}

	requestItem(id: string, opts: { force?: boolean } = {}) {
		if (this.missing.has(id)) return;
		if (!opts.force && this.#loaded.has(id)) return;
		if (this.#pending.has(id) || this.#inFlight.has(id)) return;

		this.#pending.add(id);
		this.#scheduleFlush();
	}

	ensure(item: Item) {
		if (!this.#loaded.has(item.id)) this.#hydrate(item);
	}

	revalidateTrashed(ids: Iterable<string>) {
		for (const id of ids) {
			if (this.#cache.get(id)?.deletedAt) this.requestItem(id, { force: true });
		}
	}

	async createItem(args: RouterInputs['items']['create'], refresh: boolean = true) {
		const gen = this.#generation;
		const tmpId = crypto.randomUUID();
		const now = new Date();

		this.items.push({
			id: tmpId,
			collectionId: args.collectionId,
			name: args.name,
			isDone: false,
			createdAt: now,
			updatedAt: now,
			deletedAt: null,
			properties: []
		});

		try {
			const created = await trpc().items.create.mutate({ ...args });
			if (gen !== this.#generation) return created.id;
			this.#removeFromView(tmpId);
			this.#upsertView(created);
			if (refresh) await this.refresh(this.viewShortId);
			return created.id;
		} catch (error) {
			if (gen === this.#generation) {
				this.#toastState.error(getTRPCErrorMsg(error));
				this.#removeFromView(tmpId);
			}
		}
		return null;
	}

	async updItem(args: RouterInputs['items']['update'], refresh: boolean = false) {
		const gen = this.#generation;
		const { id, ...rest } = args;
		const target = this.#cache.get(id);
		if (!target) return;

		this.#patch(id, { ...target, ...rest });
		try {
			await trpc().items.update.mutate(args);
			if (refresh) await this.refresh(this.viewShortId);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
			this.#patch(id, target);
		}
	}

	async duplicateItem(id: string, refresh: boolean = false) {
		const gen = this.#generation;
		try {
			const item = await trpc().items.duplicate.mutate(id);
			if (gen !== this.#generation) return;
			this.#upsertView(item);
			if (refresh) await this.refresh(this.viewShortId);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async deleteItem(id: string) {
		const gen = this.#generation;
		const target = this.#cache.get(id);
		if (!target) return;

		const idx = this.items.findIndex((i) => i.id === id);
		this.#cache.set(id, { ...target, deletedAt: new Date() });
		if (idx !== -1) this.#removeFromView(id);

		try {
			await trpc().items.delete.mutate(id);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
			this.#cache.set(id, target);
			if (idx !== -1) this.items.splice(Math.min(idx, this.items.length), 0, target);
		}
	}

	async restoreItem(id: string) {
		const gen = this.#generation;
		try {
			const restored = await trpc().items.restore.mutate(id);
			if (gen !== this.#generation) return;
			this.#hydrate(restored);
			await this.refresh(this.viewShortId);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async purgeItem(id: string) {
		const gen = this.#generation;
		try {
			await trpc().items.purge.mutate(id);
			if (gen !== this.#generation) return;
			this.#cache.delete(id);
			this.#loaded.delete(id);
			this.#removeFromView(id);
			this.missing.add(id);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async updPropertyRef(id: string, ref: PropertyRef, refresh: boolean = false) {
		const gen = this.#generation;
		const target = this.#cache.get(id);
		if (!target) {
			this.#toastState.error('Invalid property');
			return;
		}

		try {
			const updated = await trpc().items.updateRef.mutate({
				cid: target.collectionId,
				id,
				ref
			});
			if (gen !== this.#generation) return;
			this.#patch(id, { ...updated });
			if (refresh) await this.refresh(this.viewShortId);
		} catch (error) {
			if (gen !== this.#generation) return;
			this.#toastState.error(getTRPCErrorMsg(error));
			this.#patch(id, target);
		}
	}

	async refresh(viewShortId: number) {
		const gen = this.#generation;
		const token = ++this.#refreshToken;
		try {
			const response = await trpc().items.list.query({
				collectionId: this.collectionId,
				viewShortId
			});
			if (gen !== this.#generation || token !== this.#refreshToken) return;
			this.#setViewItems(response);
		} catch (error) {
			if (gen !== this.#generation || token !== this.#refreshToken) return;
			this.#toastState.error(getTRPCErrorMsg(error));
		}
	}

	async generatePresignedUrl(id: string, pid: string, filename: string) {
		return await trpc().items.fileUploadUrl.mutate({ id, pid, filename });
	}

	async getDownloadUrl(id: string, pid: string, filename: string) {
		return await trpc().items.fileDownloadUrl.mutate({ id, pid, filename });
	}

	async deleteFile(id: string, pid: string, filename: string) {
		return await trpc().items.deleteFile.mutate({ id, pid, filename });
	}
}

const ITEM_STATE_CTX_KEY = Symbol('ITEM_STATE_CTX_KEY');

export function setItemState(items: () => Item[]) {
	return setContext(ITEM_STATE_CTX_KEY, new ItemState(items()));
}

export function getItemState() {
	return getContext<ReturnType<typeof setItemState>>(ITEM_STATE_CTX_KEY);
}

export function itemStateFromContext(context: Map<any, any>) {
	return context.get(ITEM_STATE_CTX_KEY) as ItemState;
}
