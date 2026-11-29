import { useCallback, useEffect, useMemo, useState } from 'react';
import seedNotes from './data/seedNotes.json';
import AuthScreen from './components/AuthScreen';
import Icon from './components/Icon';
import MarkdownContent from './components/MarkdownContent';
import NoteEditor from './components/NoteEditor';
import { createExcerpt, formatDate, getTableOfContents } from './lib/format';
import {
  exportNotes,
  makeLocalNoteId,
  readExistingLocalNotes,
  readLocalNotes,
  writeLocalNotes,
} from './lib/localNotes';
import { isCloudConfigured, supabase } from './lib/supabase';
import './styles.css';

const defaultCategoryOrder = [
  'React fundamentals',
  'React Router',
  'Styling',
  'Data & state',
  'Backend & database',
  'JavaScript',
  'Data display',
];

function mapDatabaseNote(row) {
  return {
    id: row.id,
    sourceId: row.source_id,
    title: row.title,
    category: row.category,
    content: row.content,
    isImported: row.is_imported,
    isFavorite: row.is_favorite,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDatabaseNote(note, userId, sortOrder = 0) {
  return {
    user_id: userId,
    source_id: note.sourceId ?? note.id,
    title: note.title,
    category: note.category || 'Uncategorized',
    content: note.content || '',
    is_imported: Boolean(note.isImported),
    is_favorite: Boolean(note.isFavorite),
    sort_order: Number.isFinite(note.sortOrder) ? note.sortOrder : sortOrder,
    created_at: note.createdAt ?? new Date().toISOString(),
    updated_at: note.updatedAt ?? new Date().toISOString(),
  };
}

function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    const aOrder = Number.isFinite(a.sortOrder) ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const bOrder = Number.isFinite(b.sortOrder) ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return new Date(b.updatedAt ?? 0) - new Date(a.updatedAt ?? 0);
  });
}

// Email recovery links may arrive with a Supabase recovery type in the URL hash.
// Initialise this flag from the URL so the reset form is ready even if the
// PASSWORD_RECOVERY event is delivered before or around the first render.
function hasPasswordRecoveryToken() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const search = new URLSearchParams(window.location.search);
  // PKCE reset links use a one-time "code" query parameter. This app only
  // issues email reset links, so that callback should open the new-password form.
  return hash.get('type') === 'recovery'
    || search.get('type') === 'recovery'
    || search.has('code');
}

function LoadingScreen() {
  return (
    <main className="loading-screen">
      <div className="brand-mark"><Icon name="book" size={24} /></div>
      <div className="loading-mark" />
      <p>Opening your learning library…</p>
    </main>
  );
}

function SetupHelp({ onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="setup-modal" role="dialog" aria-modal="true" aria-labelledby="setup-title">
        <header className="editor-header">
          <div>
            <span className="eyebrow">CLOUD SYNC</span>
            <h2 id="setup-title">Enable sync across devices</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close setup guide"><Icon name="close" /></button>
        </header>
        <p className="setup-intro">The app is working in local mode right now. To use the same notes on your laptop, phone, and other devices, connect a Supabase project once.</p>
        <ol className="setup-steps">
          <li><strong>Create a Supabase project.</strong><span>Choose a region near you and keep the project URL and publishable key available.</span></li>
          <li><strong>Create the notes table.</strong><span>Run <code>supabase/schema.sql</code> in the Supabase SQL Editor. It creates the table and user-only security policies.</span></li>
          <li><strong>Add the environment values.</strong><span>Copy <code>.env.example</code> to <code>.env.local</code>, then add your Supabase URL and publishable key.</span></li>
          <li><strong>Deploy the app.</strong><span>Deploy this project to Vercel, then sign in with the same account on each device.</span></li>
        </ol>
        <p className="setup-footnote">Your Supabase publishable key belongs in the browser. Never put a service-role key in this app. Row Level Security is what keeps each account's notes private.</p>
        <footer className="editor-footer"><button className="button-primary" type="button" onClick={onClose}>Got it <Icon name="check" size={16} /></button></footer>
      </section>
    </div>
  );
}

function EmptyReader({ onCreate }) {
  return (
    <div className="empty-reader">
      <div className="empty-icon"><Icon name="book" size={28} /></div>
      <h2>Your next useful note starts here.</h2>
      <p>Capture a concept, keep a code example, or write down a mental model while it is fresh.</p>
      <button className="button-primary" type="button" onClick={onCreate}><Icon name="plus" size={16} /> Create a note</button>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isCloudConfigured);
  const [passwordRecovery, setPasswordRecovery] = useState(hasPasswordRecoveryToken);
  const [dataReady, setDataReady] = useState(!isCloudConfigured);
  const [notes, setNotes] = useState(() => isCloudConfigured ? [] : readLocalNotes());
  const [authMessage, setAuthMessage] = useState('');
  const [syncError, setSyncError] = useState('');
  const [selectedId, setSelectedId] = useState(isCloudConfigured ? null : seedNotes[0]?.id ?? null);
  const [activeCategory, setActiveCategory] = useState('All notes');
  const [search, setSearch] = useState('');
  const [editorNote, setEditorNote] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileView, setMobileView] = useState('list');
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Restore the Supabase session. Without credentials, this app uses localStorage.
  useEffect(() => {
    if (!isCloudConfigured || !supabase) return undefined;
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setSyncError(error.message);
      setSession(data?.session ?? null);
      setAuthReady(true);
    }).catch((error) => {
      if (mounted) {
        setSyncError(error.message || 'Could not restore your session.');
        setAuthReady(true);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      setSession(nextSession);
      setAuthMessage('');
      setSyncError('');
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Load the signed-in user's library. If it is a new account, seed it with the
  // exported chapters. On the first cloud login, migrate any local-only notes.
  useEffect(() => {
    if (!isCloudConfigured || !supabase || !session?.user?.id) return undefined;
    let active = true;
    const userId = session.user.id;
    setDataReady(false);
    setSyncError('');

    async function fetchRemoteNotes() {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data ?? [];
    }

    async function initialiseCloudLibrary() {
      try {
        let rows = await fetchRemoteNotes();
        const localNotes = readExistingLocalNotes();

        if (rows.length === 0) {
          const firstLibrary = localNotes !== null ? localNotes : seedNotes.map((note, index) => ({
            ...note,
            isFavorite: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            sortOrder: index,
          }));
          const records = firstLibrary.map((note, index) => toDatabaseNote(note, userId, index));
          const { error } = await supabase.from('notes').upsert(records, {
            onConflict: 'user_id,source_id',
            ignoreDuplicates: true,
          });
          if (error) throw error;
          rows = await fetchRemoteNotes();
        } else if (localNotes?.length) {
          // Bring over notes created in local mode without duplicating chapters
          // that are already in the signed-in cloud library.
          const knownIds = new Set(rows.map((row) => row.source_id).filter(Boolean));
          const pending = localNotes.filter((note) => !knownIds.has(note.sourceId ?? note.id));
          if (pending.length) {
            const nextOrder = Math.max(-1, ...rows.map((row) => row.sort_order ?? -1)) + 1;
            const records = pending.map((note, index) => toDatabaseNote(note, userId, nextOrder + index));
            const { error } = await supabase.from('notes').upsert(records, {
              onConflict: 'user_id,source_id',
              ignoreDuplicates: true,
            });
            if (error) throw error;
            rows = await fetchRemoteNotes();
          }
        }

        if (!active) return;
        const mapped = sortNotes(rows.map(mapDatabaseNote));
        setNotes(mapped);
        setSelectedId((current) => current && mapped.some((note) => note.id === current) ? current : mapped[0]?.id ?? null);
        setDataReady(true);
      } catch (error) {
        if (!active) return;
        setSyncError(error.message || 'Could not load notes from Supabase. Check your table setup and RLS policies.');
        setDataReady(true);
      }
    }

    initialiseCloudLibrary();

    const channel = supabase
      .channel(`notes-live-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notes',
        filter: `user_id=eq.${userId}`,
      }, async () => {
        try {
          const rows = await fetchRemoteNotes();
          if (active) setNotes(sortNotes(rows.map(mapDatabaseNote)));
        } catch (error) {
          if (active) setSyncError(error.message || 'Live sync could not refresh your notes.');
        }
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  const categories = useMemo(() => {
    const present = [...new Set(notes.map((note) => note.category).filter(Boolean))];
    return [...defaultCategoryOrder.filter((category) => present.includes(category)), ...present.filter((category) => !defaultCategoryOrder.includes(category)).sort()];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return sortNotes(notes).filter((note) => {
      const categoryMatch = activeCategory === 'All notes'
        || (activeCategory === 'Favorites' ? note.isFavorite : note.category === activeCategory);
      if (!categoryMatch) return false;
      if (!query) return true;
      return `${note.title} ${note.category} ${note.content}`.toLocaleLowerCase().includes(query);
    });
  }, [notes, activeCategory, search]);

  const activeNote = filteredNotes.find((note) => note.id === selectedId) ?? filteredNotes[0] ?? null;
  const toc = useMemo(() => getTableOfContents(activeNote?.content ?? ''), [activeNote?.content]);

  useEffect(() => {
    if (activeNote && activeNote.id !== selectedId) setSelectedId(activeNote.id);
  }, [activeNote?.id, selectedId]);

  // Keyboard shortcut: Ctrl/Cmd + K focuses the library search.
  useEffect(() => {
    function handleShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.getElementById('library-search')?.focus();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        setEditorNote(null);
        setEditorOpen(true);
      }
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false);
        setDeleteConfirm(false);
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const handleAuthenticate = useCallback(async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return { message: 'Signed in. Loading your notes…' };
  }, []);

  const handlePasswordResetRequest = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // Always send production reset emails back to the live app, even if the
      // request was started from a local development tab.
      redirectTo: 'https://react-knowledge-notes.vercel.app',
    });
    if (error) throw error;
    return { message: 'If an account exists for that email, a password reset link has been sent.' };
  }, []);

  const handlePasswordUpdate = useCallback(async (password) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setPasswordRecovery(false);
    setAuthMessage('Password updated successfully.');
    return { message: 'Password updated successfully.' };
  }, []);

  const persistLocal = useCallback((nextNotes) => {
    const ordered = sortNotes(nextNotes);
    writeLocalNotes(ordered);
    setNotes(ordered);
  }, []);

  async function handleSaveNote(draft) {
    const now = new Date().toISOString();
    if (isCloudConfigured && supabase && session?.user?.id) {
      if (editorNote) {
        const { data, error } = await supabase
          .from('notes')
          .update({ ...draft, updated_at: now })
          .eq('id', editorNote.id)
          .select('*')
          .single();
        if (error) throw error;
        const updated = mapDatabaseNote(data);
        setNotes((current) => sortNotes(current.map((note) => note.id === updated.id ? updated : note)));
        setSelectedId(updated.id);
      } else {
        const sourceId = makeLocalNoteId();
        const sortOrder = Math.max(-1, ...notes.map((note) => note.sortOrder ?? -1)) + 1;
        const { data, error } = await supabase
          .from('notes')
          .insert({
            ...draft,
            user_id: session.user.id,
            source_id: sourceId,
            is_imported: false,
            is_favorite: false,
            sort_order: sortOrder,
          })
          .select('*')
          .single();
        if (error) throw error;
        const created = mapDatabaseNote(data);
        setNotes((current) => sortNotes([...current, created]));
        setSelectedId(created.id);
      }
    } else {
      const nextNotes = [...notes];
      if (editorNote) {
        const updated = { ...editorNote, ...draft, updatedAt: now };
        persistLocal(nextNotes.map((note) => note.id === editorNote.id ? updated : note));
        setSelectedId(updated.id);
      } else {
        const id = makeLocalNoteId();
        const created = {
          id,
          sourceId: id,
          ...draft,
          isImported: false,
          isFavorite: false,
          sortOrder: Math.max(-1, ...notes.map((note) => note.sortOrder ?? -1)) + 1,
          createdAt: now,
          updatedAt: now,
        };
        persistLocal([...nextNotes, created]);
        setSelectedId(created.id);
      }
    }
    setActiveCategory('All notes');
    setSearch('');
    setMobileView('reader');
  }

  async function handleDeleteNote() {
    if (!activeNote) return;
    if (isCloudConfigured && supabase && session?.user?.id) {
      const { error } = await supabase.from('notes').delete().eq('id', activeNote.id);
      if (error) {
        setSyncError(error.message || 'Could not delete this note.');
        return;
      }
      const next = notes.filter((note) => note.id !== activeNote.id);
      setNotes(next);
      setSelectedId(next[0]?.id ?? null);
    } else {
      const next = notes.filter((note) => note.id !== activeNote.id);
      persistLocal(next);
      setSelectedId(next[0]?.id ?? null);
    }
    setDeleteConfirm(false);
  }

  async function handleFavorite(note) {
    const isFavorite = !note.isFavorite;
    const updatedAt = new Date().toISOString();
    if (isCloudConfigured && supabase && session?.user?.id) {
      const { data, error } = await supabase
        .from('notes')
        .update({ is_favorite: isFavorite, updated_at: updatedAt })
        .eq('id', note.id)
        .select('*')
        .single();
      if (error) {
        setSyncError(error.message || 'Could not update favorite status.');
        return;
      }
      const updated = mapDatabaseNote(data);
      setNotes((current) => current.map((item) => item.id === note.id ? updated : item));
    } else {
      persistLocal(notes.map((item) => item.id === note.id ? { ...item, isFavorite, updatedAt } : item));
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSyncError(error.message);
      return;
    }
    setNotes([]);
    setSelectedId(null);
    setDataReady(false);
  }

  function openNewNote() {
    setEditorNote(null);
    setEditorOpen(true);
    setMobileSidebarOpen(false);
  }

  function openEditNote() {
    if (!activeNote) return;
    setEditorNote(activeNote);
    setEditorOpen(true);
  }

  function selectCategory(category) {
    setActiveCategory(category);
    setSearch('');
    const first = sortNotes(notes).find((note) => category === 'All notes'
      || (category === 'Favorites' ? note.isFavorite : note.category === category));
    setSelectedId(first?.id ?? null);
    setMobileSidebarOpen(false);
    setMobileView('list');
  }

  function selectNote(note) {
    setSelectedId(note.id);
    setMobileView('reader');
    setMobileSidebarOpen(false);
  }

  function handleSearchChange(value) {
    setSearch(value);
    setMobileView('list');
  }

  function scrollToHeading(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (isCloudConfigured && !authReady) return <LoadingScreen />;
  if (isCloudConfigured && passwordRecovery) {
    return <AuthScreen recoveryMode onUpdatePassword={handlePasswordUpdate} />;
  }
  if (isCloudConfigured && !session) {
    return (
      <AuthScreen
        onAuthenticate={handleAuthenticate}
        onRequestPasswordReset={handlePasswordResetRequest}
      />
    );
  }
  if (isCloudConfigured && !dataReady) return <LoadingScreen />;

  return (
    <div className={`app-shell ${mobileView === 'reader' ? 'mobile-reader' : 'mobile-list'}`}>
      {mobileSidebarOpen && <button className="sidebar-scrim" type="button" onClick={() => setMobileSidebarOpen(false)} aria-label="Close navigation" />}

      <aside className={`sidebar ${mobileSidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Icon name="book" size={22} /></div>
          <div className="brand-copy"><strong>fieldnotes</strong><span>YOUR LEARNING LIBRARY</span></div>
          <button className="icon-button mobile-close" type="button" onClick={() => setMobileSidebarOpen(false)} aria-label="Close navigation"><Icon name="close" /></button>
        </div>

        <button className="new-note-button" type="button" onClick={openNewNote}>
          <Icon name="plus" size={17} /> New note <span>⌘ N</span>
        </button>

        <label className="search-box" htmlFor="library-search">
          <Icon name="search" size={16} />
          <input
            id="library-search"
            type="search"
            aria-label="Search notes"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
            placeholder="Search your notes"
          />
          <kbd>⌘ K</kbd>
        </label>

        <div className="sidebar-section-label">LIBRARY</div>
        <nav className="primary-nav" aria-label="Library filters">
          <button type="button" className={activeCategory === 'All notes' ? 'active' : ''} onClick={() => selectCategory('All notes')}>
            <span className="nav-icon"><Icon name="list" size={16} /></span><span>All notes</span><span className="nav-count">{notes.length}</span>
          </button>
          <button type="button" className={activeCategory === 'Favorites' ? 'active' : ''} onClick={() => selectCategory('Favorites')}>
            <span className="nav-icon"><Icon name="star" size={16} /></span><span>Favorites</span><span className="nav-count">{notes.filter((note) => note.isFavorite).length}</span>
          </button>
        </nav>

        <div className="sidebar-section-label category-label">CATEGORIES</div>
        <nav className="category-nav" aria-label="Note categories">
          {categories.map((category, index) => (
            <button key={category} type="button" className={activeCategory === category ? 'active' : ''} onClick={() => selectCategory(category)}>
              <span className={`category-dot dot-${index % 6}`} />
              <span>{category}</span>
              <span className="nav-count">{notes.filter((note) => note.category === category).length}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className={`sync-card ${isCloudConfigured ? 'sync-cloud' : 'sync-local'}`}>
            <div className="sync-card-icon"><Icon name="cloud" size={17} /></div>
            <div className="sync-copy">
              <strong>{isCloudConfigured ? 'Cloud sync on' : 'Local workspace'}</strong>
              <span>{isCloudConfigured ? 'Your notes are backed up' : 'Saved in this browser only'}</span>
            </div>
            {!isCloudConfigured && <button type="button" className="sync-help" onClick={() => setSetupOpen(true)} aria-label="Set up cloud sync">Set up</button>}
          </div>
          {isCloudConfigured ? (
            <div className="account-row">
              <div className="avatar">{session?.user?.email?.slice(0, 1).toUpperCase() ?? 'U'}</div>
              <div className="account-email">{session?.user?.email}</div>
              <button type="button" className="sign-out-button" onClick={handleSignOut}>Sign out</button>
            </div>
          ) : (
            <div className="sidebar-privacy">Private on this device <span>·</span> Export a backup often</div>
          )}
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-button mobile-menu" type="button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button>
            <div className="breadcrumbs"><span>Library</span><Icon name="chevron" size={13} /><strong>{activeNote?.category ?? activeCategory}</strong></div>
          </div>
          <div className="topbar-actions">
            <span className={`storage-status ${isCloudConfigured ? 'online' : ''}`}><span />{isCloudConfigured ? 'Synced' : 'Local mode'}</span>
            <button className="icon-button export-button" type="button" onClick={() => exportNotes(notes)} title="Export a backup" aria-label="Export notes"><Icon name="download" /></button>
            <button className="top-add-button" type="button" onClick={openNewNote}><Icon name="plus" size={16} /> <span>New note</span></button>
          </div>
        </header>

        {syncError && (
          <div className="sync-error" role="alert">
            <span>{syncError}</span>
            <button type="button" onClick={() => setSyncError('')} aria-label="Dismiss error"><Icon name="close" size={15} /></button>
          </div>
        )}
        {authMessage && <div className="sync-message" role="status">{authMessage}</div>}

        <div className="workspace">
          <section className="note-list-panel" aria-label="Notes list">
            <div className="note-list-heading">
              <span className="eyebrow">{activeCategory === 'All notes' ? 'YOUR COLLECTION' : activeCategory.toUpperCase()}</span>
              <div className="note-list-title-row">
                <h1>{activeCategory === 'All notes' ? 'All notes' : activeCategory}</h1>
                <span className="total-count">{filteredNotes.length}</span>
              </div>
              <p>{search ? `Matches for “${search}”` : activeCategory === 'Favorites' ? 'Notes you saved for later' : 'Your saved learning chapters'}</p>
            </div>

            <div className="note-list-scroll">
              {filteredNotes.length ? filteredNotes.map((note) => (
                <div key={note.id} className={`note-list-item ${activeNote?.id === note.id ? 'selected' : ''}`}>
                  <button type="button" className="note-select-button" onClick={() => selectNote(note)} aria-current={activeNote?.id === note.id ? 'page' : undefined}>
                    <span className="note-item-category">{note.category}</span>
                    <strong>{note.title}</strong>
                    <span className="note-item-excerpt">{createExcerpt(note.content, 98)}</span>
                    <span className="note-item-meta">{note.isImported ? 'IMPORTED CHAPTER' : 'YOUR NOTE'} <span>·</span> {formatDate(note.updatedAt)}</span>
                  </button>
                  <button type="button" className={`note-star ${note.isFavorite ? 'is-favorite' : ''}`} onClick={() => handleFavorite(note)} aria-label={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'} title={note.isFavorite ? 'Remove favorite' : 'Add favorite'}>
                    <Icon name="star" size={15} />
                  </button>
                </div>
              )) : (
                <div className="empty-list">
                  <div className="empty-list-icon"><Icon name={search ? 'search' : 'book'} size={20} /></div>
                  <strong>{search ? 'No matching notes' : activeCategory === 'Favorites' ? 'No favorites yet' : 'Nothing in this category yet'}</strong>
                  <p>{search ? 'Try a different keyword or search a concept.' : 'Create a note to start building this section.'}</p>
                  {!search && <button type="button" onClick={openNewNote}>Create note <Icon name="arrow" size={14} /></button>}
                </div>
              )}
            </div>
            <div className="list-footnote"><Icon name="spark" size={14} /><span>{notes.length} chapters in your knowledge base</span></div>
          </section>

          <main className="reader-panel">
            {activeNote ? (
              <>
                <div className="reader-scroll" key={activeNote.id}>
                  <article className="note-article">
                    <div className="article-overline">
                      <span className="category-pill">{activeNote.category}</span>
                      <span className="article-updated"><Icon name="clock" size={13} /> Updated {formatDate(activeNote.updatedAt)}</span>
                      {activeNote.isImported && <span className="imported-pill">FROM YOUR REACT NOTES</span>}
                    </div>
                    <div className="article-title-row">
                      <h1>{activeNote.title}</h1>
                      <div className="article-actions">
                        <button type="button" className={`icon-button favorite-action ${activeNote.isFavorite ? 'is-favorite' : ''}`} onClick={() => handleFavorite(activeNote)} aria-label={activeNote.isFavorite ? 'Remove from favorites' : 'Add to favorites'} title={activeNote.isFavorite ? 'Remove favorite' : 'Add favorite'}><Icon name="star" size={18} /></button>
                        <button type="button" className="icon-button" onClick={openEditNote} aria-label="Edit note" title="Edit note"><Icon name="edit" size={17} /></button>
                        <button type="button" className="icon-button delete-action" onClick={() => setDeleteConfirm(true)} aria-label="Delete note" title="Delete note"><Icon name="trash" size={17} /></button>
                      </div>
                    </div>
                    <p className="article-excerpt">{createExcerpt(activeNote.content, 220)}</p>
                    <div className="article-divider" />
                    <MarkdownContent content={activeNote.content} />
                    <div className="article-endnote"><span /> END OF NOTE <span /></div>
                  </article>
                </div>
                {toc.length > 0 && (
                  <aside className="toc-panel" aria-label="On this page">
                    <div className="toc-heading">ON THIS PAGE</div>
                    <nav>
                      {toc.map((item, index) => (
                        <button key={`${item.id}-${index}`} type="button" className={`toc-link toc-level-${item.level}`} onClick={() => scrollToHeading(item.id)} title={item.title}>
                          {item.title}
                        </button>
                      ))}
                    </nav>
                  </aside>
                )}
                <button className="mobile-back-button" type="button" onClick={() => setMobileView('list')}><Icon name="chevron" size={15} /> Back to notes</button>
              </>
            ) : (
              <EmptyReader onCreate={openNewNote} />
            )}
          </main>
        </div>
      </div>

      {editorOpen && (
        <NoteEditor
          note={editorNote}
          categories={categories}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveNote}
        />
      )}
      {setupOpen && <SetupHelp onClose={() => setSetupOpen(false)} />}
      {deleteConfirm && activeNote && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setDeleteConfirm(false)}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <div className="confirm-icon"><Icon name="trash" size={21} /></div>
            <h2 id="delete-title">Delete this note?</h2>
            <p><strong>{activeNote.title}</strong> will be removed from your library. This cannot be undone.</p>
            <div className="confirm-actions">
              <button className="button-secondary" type="button" onClick={() => setDeleteConfirm(false)}>Cancel</button>
              <button className="button-danger" type="button" onClick={handleDeleteNote}>Delete note</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}