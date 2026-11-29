# Fieldnotes — React Learning Library

A searchable notes app preloaded from the **“Jonas Udemy React Notes”** marker through the end of the uploaded Evernote export.

## What's included

- 14 imported chapters, organized by topic.
- 37 diagrams/images extracted from the Evernote export.
- Markdown rendering for headings, code examples, tables, lists, links and images.
- Search across note titles, categories and note content.
- Create, edit, delete and favorite notes.
- A table of contents for each chapter.
- JSON backup export.
- Local browser storage when Supabase is not configured.
- Sign-in-only access for the owner's private notes, with live refresh across devices.

## Run the app locally

Use Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. With no Supabase environment variables, the app starts in **local mode** and saves changes in the current browser using `localStorage`.

## Enable cloud sync across devices

### 1. Create a Supabase project

Use the existing **Store Management Dashboard** Supabase project configured for this app. The app uses its Project URL and Publishable key. Do not use a service-role key in browser code.

### 2. Create the notes table and security rules

Open the Supabase **SQL Editor** and run the complete script in `supabase/schema.sql`.

The script creates `public.notes`, enables Row Level Security, and grants each authenticated user access only to rows where `user_id` matches their account.

In Supabase, open **Authentication → URL Configuration**. Set the Site URL to your local app while developing (`http://localhost:5173`) and add your deployed domain to the redirect URL allow-list when you publish the app. This is needed for email-confirmation links to return to the right website.

### 3. Add environment variables

Copy `.env.example` to `.env.local` and fill in your project values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Restart the dev server after changing environment variables:

```bash
npm run dev
```

The app is sign-in only; it does not offer public account creation. A **Forgot password?** link lets you request a secure reset email and choose a new password. Create the single owner account once in the Supabase Dashboard under **Authentication → Users → Add user**, then sign in here. The app automatically imports the 14 chapters and the available images into that account. On the first cloud sign-in, notes previously created in local mode are also migrated if the cloud library is empty (and any local notes not already present are added if the cloud library has existing rows).

### 4. Use the app on more than one device

Deploy this same project to Vercel (or another static frontend host), set the two environment variables in that host's project settings, and redeploy. Sign in with the same account on every device. Supabase stores the notes in PostgreSQL; Realtime refreshes open clients when notes change elsewhere.

## Editing notes

The editor uses Markdown. A new note can use headings, bullet/numbered lists, links, tables and fenced code blocks. Example:

````md
## Why this matters

Write the concept in your own words.

```jsx
function Example() {
  return <div>Hello</div>;
}
```
````

The imported chapters keep their code examples and tables. You can edit an imported chapter from the Edit button, or create smaller notes for individual concepts.

## Backups

Use the download icon in the top bar to export a JSON backup of the current library. Keep a copy before making large changes.

## Project structure

```text
src/
  components/       Auth screen, note editor, Markdown renderer, icons
  data/             Imported React notes (seedNotes.json)
  lib/              Supabase client, local storage and formatting helpers
  App.jsx           Main application and note workflows
  styles.css        Responsive interface styles
public/assets/      Diagrams extracted from the Evernote export
supabase/schema.sql Database table, RLS policies and Realtime publication
```

## Important security note

The browser contains only the Supabase publishable key. Keep Row Level Security enabled. Never put the Supabase service-role key in `.env.local`, Vercel frontend variables, or client-side source code.