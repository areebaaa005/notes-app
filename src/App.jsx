import React, { useState, useEffect } from 'react';
import { db } from './db';
import { useLiveQuery } from 'dexie-react-hooks';

function App() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  useEffect(() => {
    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    });

    window.addEventListener('appinstalled', () => {
      setShowInstallBtn(false);
      setDeferredPrompt(null);
    });

    if (isOnline) {
      syncNotesWithBackend();
    }

    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, [isOnline]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setShowInstallBtn(false);
    setDeferredPrompt(null);
  };

  const syncNotesWithBackend = async () => {
    const offlineNotes = await db.notes.where('synced').equals(0).toArray();
    if (offlineNotes.length > 0) {
      for (const note of offlineNotes) {
        try {
          const response = await fetch('https://jsonplaceholder.typicode.com/posts', {
            method: 'POST',
            body: JSON.stringify(note),
            headers: { 'Content-type': 'application/json; charset=UTF-8' },
          });
          if (response.ok) await db.notes.update(note.id, { synced: 1 });
        } catch (err) {
          console.log("Sync failed");
        }
      }
    }
  };

  const notes = useLiveQuery(() => db.notes.toArray());
  const filteredNotes = notes?.filter(note => 
    note.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    note.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      alert("Please enter both a Title and Content!");
      return;
    }
    try {
      const noteData = {
        title, content,
        synced: isOnline ? 1 : 0,
        lastUpdated: Date.now(),
      };
      if (editingId) {
        await db.notes.update(editingId, noteData);
        setEditingId(null);
      } else {
        await db.notes.add(noteData);
      }
      if (isOnline) syncNotesWithBackend();
      setTitle(''); setContent('');
    } catch (error) { console.error("Error saving:", error); }
  };

  const startEdit = (note) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteNote = async (id) => {
    if (window.confirm("Are you sure you want to delete this note?")) {
      await db.notes.delete(id);
    }
  };

  return (
    <div className="min-h-screen bg-[#f9fafb] text-slate-800 font-sans p-4 md:p-6">
      <div className="max-w-2xl mx-auto">
        
        {/* HEADER AREA: Title left, Controls right */}
        <div className="flex justify-between items-start mb-6">
          <header>
            <h1 className="text-2xl font-black text-blue-600 tracking-tight">Notes<span className="text-slate-400">App</span></h1>
            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mt-1">Manage your thoughts here</p>
          </header>

          <div className="flex flex-col items-end gap-2">
            {showInstallBtn && (
              <button 
                onClick={handleInstallClick}
                className="bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg shadow-md transition-all active:scale-95"
              >
                📲 Install App
              </button>
            )}
            <div className={`px-2 py-1 rounded-md border flex items-center gap-1.5 ${isOnline ? 'bg-green-50 border-green-100 text-green-600' : 'bg-red-50 border-red-100 text-red-600'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500 animate-pulse'}`}></span>
              <span className="text-[10px] font-black uppercase tracking-tighter">{isOnline ? 'Online' : 'Offline'}</span>
            </div>
          </div>
        </div>

        {/* SEARCH BAR: More compact */}
        <div className="relative mb-6">
          <input
            type="text"
            placeholder="Search your notes..."
            className="w-full p-3 pl-10 pr-10 border border-slate-200 rounded-xl shadow-sm outline-none focus:ring-2 focus:ring-blue-100 bg-white transition-all text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <span className="absolute left-3.5 top-3.5 text-slate-400 text-xs">🔍</span>
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-3.5 top-3 text-slate-400 hover:text-red-500 font-bold">×</button>
          )}
        </div>

        {/* SEARCH RESULTS PREVIEW (Keeping your logic) */}
        {searchTerm && (
          <div className="mb-8 p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
            {filteredNotes && filteredNotes.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[10px] font-black text-blue-600 uppercase mb-2">Search Results</p>
                {filteredNotes.map(note => (
                  <div key={note.id} className="bg-white p-3 rounded-lg border border-blue-100 flex justify-between items-center shadow-sm">
                    <div className="overflow-hidden">
                      <h4 className="font-bold text-sm truncate">{note.title}</h4>
                      <p className="text-xs text-slate-500 truncate">{note.content}</p>
                    </div>
                    <button onClick={() => startEdit(note)} className="text-blue-600 text-xs font-bold ml-4">Edit</button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-red-500 font-bold text-sm">No such note available!</p>
              </div>
            )}
          </div>
        )}

        {/* ADD/EDIT FORM: Professional and compact */}
        <section className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <h2 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">
            {editingId ? "✏️ Edit Mode" : "➕ Create Note"}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              placeholder="Title..."
              className="w-full p-2.5 bg-slate-50 border border-transparent rounded-lg focus:bg-white focus:border-blue-200 outline-none transition-all text-sm font-semibold"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              placeholder="Content..."
              className="w-full p-2.5 bg-slate-50 border border-transparent rounded-lg h-24 focus:bg-white focus:border-blue-200 outline-none resize-none transition-all text-sm"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className={`flex-1 py-2.5 rounded-lg font-bold text-white text-sm shadow-md transition-all active:scale-[0.98] ${
                  editingId ? 'bg-orange-500' : 'bg-blue-600'
                }`}
              >
                {editingId ? 'Update Note' : 'Save Note'}
              </button>
              {editingId && (
                <button 
                  type="button" 
                  onClick={() => {setEditingId(null); setTitle(''); setContent('');}}
                  className="px-4 py-2.5 bg-slate-100 text-slate-500 font-bold rounded-lg text-sm hover:bg-slate-200"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* ALL NOTES LIST */}
        {!searchTerm && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
              <span className="w-1 h-3 bg-blue-600 rounded-full"></span>
              <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Library</h3>
            </div>
            <div className="grid gap-3">
              {notes?.map(note => (
                <div key={note.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-all group relative border-l-4 border-l-blue-500">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-bold text-base text-slate-800">{note.title}</h3>
                    <div className="flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => startEdit(note)} className="text-blue-500 text-[11px] font-bold">EDIT</button>
                      <button onClick={() => deleteNote(note.id)} className="text-red-400 text-[11px] font-bold">DELETE</button>
                    </div>
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed mb-3 line-clamp-3">{note.content}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                    <span className="text-[9px] text-slate-400 font-bold">
                      {new Date(note.lastUpdated).toLocaleDateString()}
                    </span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-tighter ${note.synced ? 'bg-green-50 text-green-600' : 'bg-orange-50 text-orange-600'}`}>
                      {note.synced ? '✓ Synced' : '⏳ Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;