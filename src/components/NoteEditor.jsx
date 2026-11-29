import { useEffect, useState } from 'react';
import MarkdownContent from './MarkdownContent';
import Icon from './Icon';

const defaultCategories = [
  'React fundamentals',
  'React Router',
  'Styling',
  'Data & state',
  'Backend & database',
  'JavaScript',
  'Data display',
  'Uncategorized',
];

export default function NoteEditor({ note, categories, onClose, onSave }) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [category, setCategory] = useState(note?.category ?? 'React fundamentals');
  const [content, setContent] = useState(note?.content ?? '');
  const [mode, setMode] = useState('write');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Add a title before saving.');
      return;
    }
    if (!content.trim()) {
      setError('Add some note content before saving.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        category: category.trim() || 'Uncategorized',
        content: content.trim(),
      });
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'The note could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const categoryOptions = [...new Set([...defaultCategories, ...(categories ?? [])])];

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
      <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <header className="editor-header">
          <div>
            <span className="eyebrow">YOUR KNOWLEDGE LIBRARY</span>
            <h2 id="editor-title">{note ? 'Edit note' : 'Create a note'}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} disabled={saving} aria-label="Close editor">
            <Icon name="close" />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="note-title">Title</label>
          <input
            id="note-title"
            className="text-field title-field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Give this note a clear title"
            maxLength={120}
            autoFocus
          />

          <label className="field-label" htmlFor="note-category">Category</label>
          <input
            id="note-category"
            className="text-field"
            list="note-category-options"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Choose or type a category"
            maxLength={60}
          />
          <datalist id="note-category-options">
            {categoryOptions.map((item) => <option key={item} value={item} />)}
          </datalist>

          <div className="editor-section-head">
            <label className="field-label" htmlFor="note-content">Content</label>
            <div className="segmented-control" role="group" aria-label="Editor mode">
              <button type="button" className={mode === 'write' ? 'active' : ''} onClick={() => setMode('write')}>Write</button>
              <button type="button" className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}>Preview</button>
            </div>
          </div>

          {mode === 'write' ? (
            <textarea
              id="note-content"
              className="text-field note-textarea"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder={'Write your note in Markdown…\n\n## Main idea\nExplain the concept in your own words.\n\n```jsx\nfunction Example() {\n  return <div>Hello</div>;\n}\n```'}
              spellCheck="true"
            />
          ) : (
            <div className="editor-preview"><MarkdownContent content={content} /></div>
          )}

          <div className="editor-hint">
            <span>Markdown supported: headings, lists, links, tables and fenced code blocks.</span>
            <span>{content.length.toLocaleString()} characters</span>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="editor-footer">
            <button className="button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="button-primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : note ? 'Save changes' : 'Create note'}
              {!saving && <Icon name="arrow" size={16} />}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}