// Store the MP3 and its reflection together, committing only complete entries.
let databasePromise;
function openArchive() {
  if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('emostudio-emotion-archive', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('entries', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other EMONO tabs and try again.'));
  }).catch(error => { databasePromise = undefined; throw error; });
  return databasePromise;
}

export async function loadArchive() {
  const db = await openArchive();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('entries', 'readonly');
    const request = transaction.objectStore('entries').getAll();
    transaction.oncomplete = () => resolve(request.result.sort((a, b) => new Date(a.date) - new Date(b.date)));
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function saveArchiveEntry(entry) {
  const db = await openArchive();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('entries', 'readwrite');
    transaction.objectStore('entries').put(entry);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}
