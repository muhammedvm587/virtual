import { getStore } from '@netlify/blobs';
import { handleChat } from '../../server/chat.mjs';

export const config = { path: '/api/chat' };

// Sequence writes within an instance. Conditional writes protect concurrent
// updates by other function instances, including expiry during a read.
let writes = Promise.resolve();

export default function chat(request) {
  const blobs = getStore({ name: 'darul-falah-chat', consistency: 'strong' });
  return handleChat(request, {
    load: () => blobs.getWithMetadata('room', { type: 'json' }),
    commit(messages, etag) {
      const conditions = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
      const result = writes.then(() => blobs.setJSON('room', messages, conditions));
      writes = result.then(() => {}, () => {});
      return result.then(response => response.modified);
    },
  });
}
