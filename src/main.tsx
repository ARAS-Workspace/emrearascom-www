import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';

import App from './App';
import AppRouter from './router/browser';

import '@shared/styles/carbon-config.scss';
import '@shared/styles/print.scss';

import { printConsoleBranding } from '@shared/utils/console-branding';
printConsoleBranding();

// Before the app renders, so the listener is in place before the first lazy
// route is reached. See the module comment for what it recovers from.
import { installChunkReloadGuard } from '@shared/utils/chunk-reload';
installChunkReloadGuard();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Failed to find the root element');
}

// A document rendered at build time is adopted as it stands, in the locale
// and theme it was written in. An empty root (the development server) is
// rendered from scratch.
const rendered = rootElement.hasChildNodes();
const html = document.documentElement;

const app = (
  <StrictMode>
    <App
      locale={rendered ? html.lang : undefined}
      theme={rendered ? (html.getAttribute('data-carbon-theme') ?? undefined) : undefined}
    >
      <AppRouter />
    </App>
  </StrictMode>
);

if (rendered) {
  ReactDOM.hydrateRoot(rootElement, app);
} else {
  ReactDOM.createRoot(rootElement).render(app);
}
