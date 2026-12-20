import { describeStoreContract } from '../testing/storeContract';
import { MemoryStore } from './WorldStore';

describeStoreContract('MemoryStore', async () => {
  const store = new MemoryStore();
  return {
    store,
    plantRaw: async (id, raw) => {
      store.worlds.set(id, raw);
    },
    dispose: async () => undefined,
  };
});
