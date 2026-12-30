import { getStore } from '@netlify/blobs';
import { handleStage } from '../../server/stage.mjs';

export const config = { path: '/api/stage' };

// Within a warm function instance, sequence manifest updates. The conditional
// write also protects the manifest from other instances updating it concurrently.
let writes = Promise.resolve();

export default function stage(request) {
  const blobs = getStore({ name: 'darul-falah-stage', consistency: 'strong' });
  const store = {
    load: () => blobs.getWithMetadata('stage', { type: 'json' }),
    commit: async (data, etag) => {
      const conditions = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
      return (await blobs.setJSON('stage', data, conditions)).modified;
    },
    get: key => blobs.get(key, { type: 'arrayBuffer' }),
    put: (key, bytes) => blobs.set(key, Uint8Array.from(bytes).buffer),
    remove: key => blobs.delete(key),
  };
  const serve = () => handleStage(request, store, process.env.ADMIN_KEY?.trim());
  if (request.method !== 'POST') return serve();
  const response = writes.then(serve);
  writes = response.then(() => {}, () => {});
  return response;
}
