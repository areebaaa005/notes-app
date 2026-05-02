import Dexie from 'dexie';

export const db = new Dexie('NotesAppDB');

db.version(1).stores({
  notes: '++id, title, content, synced, lastUpdated'
});

// Check karein ke DB initialize ho raha hai ya nahi
db.open().then(() => {
  console.log("Database opened successfully!");
}).catch((err) => {
  console.error("Failed to open DB:", err);
});