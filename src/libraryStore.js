// Keep the original database and schema. A file and its card share one commit.
// Shelf rearrangements never rewrite large book files.
let queue = Promise.resolve();
function access(key, value, attachment, remove = []) {
  const operation = queue.then(() => new Promise((resolve, reject) => {
    const q = indexedDB.open('FolioBook', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('library');
    q.onerror = () => reject(q.error);
    q.onblocked = () => reject(new Error('Database busy'));
    q.onsuccess = () => {
      const db = q.result;
      try {
        const tx = db.transaction('library', value ? 'readwrite' : 'readonly');
        const table = tx.objectStore('library');
        tx.onabort = () => reject(tx.error);
        try {
          if (attachment) table.put(attachment.file, 'file:' + attachment.id);
          for (const id of remove) table.delete('file:' + id);
          const request = value ? table.put(value, key) : table.get(key);
          tx.oncomplete = () => resolve(request.result);
        } catch (error) {
          tx.abort();
          reject(error);
        }
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  }));
  queue = operation.catch(() => {});
  return operation;
}
export const store = (value, attachment, remove) => access('state', value, attachment, remove);
export const loadFile = (id) => access('file:' + id);
export const flushed = () => queue;
