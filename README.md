# Kotomot React

> **Kotomot** — *koto* (言, Japanese for "word") + *mot* (French for "word"). Words meeting words: that is translation.

A React translation library with IndexedDB caching for optimal performance.

## For AI coding agents

Drop [`SKILL.md`](./SKILL.md) into your AI editor / Claude Code workspace and it learns how to use this library. Tells the agent when to reach for it, the install + canonical pattern, the public API, and the gotchas that are easy to miss.

## Installation

```bash
npm install kotomot-react
# or
yarn add kotomot-react
```

## Usage

### Basic Setup with Provider

```tsx
import React from 'react';
import { KotoProvider } from 'kotomot-react';

function App() {
  return (
    <KotoProvider
      apiKey="your-api-key"
      projectId="your-project-id"      // your project slug or ID
      defaultLocale="en"
      apiUrl="https://api.kotomot.app" // optional — defaults to Kotomot (full /v1/translations endpoint also accepted)
    >
      <YourApp />
    </KotoProvider>
  );
}
```

> **Use a read-only API key.** The key ships inside your app's JavaScript, so anyone can read it — even from an env var such as `VITE_…` or `NEXT_PUBLIC_…`. Create it in the dashboard with **only** the *Read Translations* permission. A key with *Write Translations* or *Admin* would let anyone change your app's text. If a key leaks, revoke it and create a new one.

### Using the Translation Hook

```tsx
import React from 'react';
import { useTranslation } from 'kotomot-react';

function MyComponent() {
  const { t, locale, loading } = useTranslation();

  if (loading) {
    return <div>Loading translations...</div>;
  }

  return (
    <div>
      <h1>{t('checkout.payment.title')}</h1>
      <p>{t('checkout.payment.description', 'Default fallback text')}</p>
      <p>Current locale: {locale}</p>
    </div>
  );
}
```

### Server-side rendering (Next.js / Remix)

Fetch translations on the server with [`kotomot-node-sdk`](https://www.npmjs.com/package/kotomot-node-sdk) and pass them to the provider via `initialTranslations` — the markup is translated in the server response (no flash, no hydration mismatch), and the client revalidates by version in the background.

```tsx
// Next.js App Router — a Server Component
import { KotoClient } from 'kotomot-node-sdk';
import { KotoProvider } from 'kotomot-react';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const locale = 'en'; // from the request / route
  const koto = new KotoClient({ apiKey: process.env.KOTOMOT_API_KEY! }); // server-only env var
  const initialTranslations = await koto.getTranslations('your-project', { locale });

  return (
    <KotoProvider
      apiKey={process.env.NEXT_PUBLIC_KOTOMOT_KEY!} // public: must be a read-only key
      projectId="your-project"
      defaultLocale={locale}
      initialLocale={locale}
      initialTranslations={initialTranslations}
    >
      {children}
    </KotoProvider>
  );
}
```

The SDK is SSR-safe: IndexedDB/localStorage are only touched in the browser, so it renders cleanly on the server.

### Using the Standalone Translation Function

For non-React contexts or utility functions:

```typescript
import { t, initTranslations } from 'kotomot-react';

// Initialize once in your app
await initTranslations('en');

// Use anywhere
const title = t('checkout.payment.title');
const notFound = t('some.missing.key'); // Returns 'some.missing.key'
const withFallback = t('some.missing.key', 'Fallback text'); // Returns 'Fallback text'
```

### Translation with Interpolation

```typescript
import { ti } from 'kotomot-react';

// If translation is: "Hello, {{name}}! You have {{count}} items."
const message = ti('greeting.message', {
  name: 'John',
  count: 5
});
// Returns: "Hello, John! You have 5 items."
```

### Pluralization

```typescript
import { tp } from 'kotomot-react';

// Translations:
// "items.zero": "No items"
// "items.one": "One item"
// "items.other": "{{count}} items"

tp('items', 0);  // "No items"
tp('items', 1);  // "One item"
tp('items', 5);  // "5 items"
```

## Features

- **Automatic Caching**: Translations are cached in IndexedDB for offline access and faster loads
- **Background Updates**: Cached translations are served immediately while fresh data is fetched in the background
- **Nested Keys**: Support for nested translation keys using dot notation
- **TypeScript Support**: Full TypeScript support with type definitions
- **Offline Support**: Works offline using cached translations
- **Flexible API**: Use with React hooks or standalone functions

## API Reference

### KotoProvider

The main provider component that manages translations.

**Props:**
- `apiKey` (string, required): A **read-only** API key (*Read Translations* permission only). It is visible to anyone using your app.
- `projectId` (string, required): Your project's slug or ID (find it on the project page in Kotomot)
- `defaultLocale` (string, required): The default locale to use (e.g. `"en"`)
- `apiUrl` (string, optional): API host or full endpoint. Defaults to `https://api.kotomot.app`. Pass just the host (the SDK appends `/v1/translations`) or the full endpoint — both work. Self-hosters pass their own domain.
- `children` (ReactNode, required): Your app components

### useTranslation()

Hook that returns translation utilities.

**Returns:**
- `t(key: string, fallback?: string): string` - Translation function
- `locale: string` - Current locale
- `loading: boolean` - Loading state

### t(key: string, fallback?: string): string

Standalone translation function.

**Parameters:**
- `key`: The translation key (supports dot notation)
- `fallback`: Optional fallback value if translation not found

**Returns:** The translated string or the key if not found

### Storage

Translations are automatically cached in IndexedDB with:
- 1-hour cache duration (configurable)
- Automatic cleanup of expired entries
- Per-locale storage

## License

MIT
