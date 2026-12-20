// RoutedStore: one WorldStore over the device store and (when offered) the Pi store.
import type { Decoded, LoadedWorld, WorldEdits, WorldListEntry, WorldMeta } from './saveFormat';
import { compareListEntries } from './saveFormat';
import type { WorldStates } from '../world/blockState';
import type { WorldStore } from './WorldStore';

export type WorldLocation = 'device' | 'pi';
export type LocatedEntry = WorldListEntry & { location: WorldLocation };

export interface LocatedList {
  entries: LocatedEntry[];
  /** The Pi list could not be read: only device worlds are shown. */
  piFailed: boolean;
}

export class RoutedStore implements WorldStore {
  private readonly where = new Map<string, WorldLocation>();

  constructor(
    private readonly device: WorldStore,
    private readonly pi: WorldStore | null,
  ) {}

  async listLocated(): Promise<LocatedList> {
    const deviceEntries = await this.device.list();
    let piEntries: WorldListEntry[] = [];
    let piFailed = false;
    if (this.pi) {
      try {
        piEntries = await this.pi.list();
      } catch {
        piFailed = true;
      }
    }
    // An id in both stores is listed once, from the device.
    const deviceIds = new Set(deviceEntries.map((entry) => entry.id));
    const merged: LocatedEntry[] = [
      ...deviceEntries.map((entry): LocatedEntry => ({ ...entry, location: 'device' })),
      ...piEntries
        .filter((entry) => !deviceIds.has(entry.id))
        .map((entry): LocatedEntry => ({ ...entry, location: 'pi' })),
    ].sort(compareListEntries);
    this.forget('device');
    if (!piFailed) this.forget('pi');
    for (const entry of merged) this.where.set(entry.id, entry.location);
    return { entries: merged, piFailed };
  }

  async list(): Promise<WorldListEntry[]> {
    return (await this.listLocated()).entries.map(({ location: _location, ...entry }) => entry);
  }

  create(meta: WorldMeta): Promise<void> {
    return this.createAt('device', meta);
  }

  async createAt(location: WorldLocation, meta: WorldMeta): Promise<void> {
    const store = this.storeFor(location);
    await store.create(meta);
    this.where.set(meta.id, location);
  }

  locationOf(id: string): WorldLocation | null {
    return this.where.get(id) ?? null;
  }

  /** An id nobody listed or created has no world to load. */
  async load(id: string): Promise<Decoded<LoadedWorld> | null> {
    const location = this.where.get(id);
    return location ? this.storeFor(location).load(id) : null;
  }

  async saveMeta(meta: WorldMeta): Promise<void> {
    return this.routed(meta.id).saveMeta(meta);
  }

  async saveChunks(
    worldId: string,
    edits: WorldEdits,
    keys: Iterable<string>,
    states?: WorldStates,
  ): Promise<void> {
    return this.routed(worldId).saveChunks(worldId, edits, keys, states);
  }

  async delete(id: string): Promise<void> {
    await this.routed(id).delete(id);
    this.where.delete(id);
  }

  private forget(location: WorldLocation): void {
    for (const [id, at] of this.where) if (at === location) this.where.delete(id);
  }

  private storeFor(location: WorldLocation): WorldStore {
    if (location === 'device') return this.device;
    if (!this.pi) throw new Error('The Pi store is not offered');
    return this.pi;
  }

  private routed(id: string): WorldStore {
    const location = this.where.get(id);
    if (!location) throw new Error(`Unknown world ${id}`);
    return this.storeFor(location);
  }
}
