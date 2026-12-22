import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import { Profiler, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { ScriptKind } from '../shared/scripts';
import { App } from './app/App';
import { PerfRecordingBadge } from './app/PerfRecordingBadge';
import { PopupWindow } from './app/PopupWindow';
import { SCRIPT_KINDS } from './features/scripts/script-kinds';
import { onRenderProfile, startPerfCollector } from './lib/perf';
import './styles/fonts.css';
import './styles/tailwind.css';

const isScriptKind = (value: string | null): value is ScriptKind =>
  value !== null && value in SCRIPT_KINDS;

/** Script windows load this same page and say in the URL what to show; see popup-window.ts. */
function Root() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('popup');
  const name = params.get('name');
  const popupId = params.get('id');

  if (isScriptKind(type) && name && popupId) {
    return (
      <Profiler id="Popup" onRender={onRenderProfile}>
        <PopupWindow type={type} name={name} popupId={popupId} />
      </Profiler>
    );
  }
  return (
    <>
      <Profiler id="App" onRender={onRenderProfile}>
        <App />
      </Profiler>
      <PerfRecordingBadge />
    </>
  );
}

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no #root element');

startPerfCollector();

createRoot(container).render(
  <StrictMode>
    <MantineProvider>
      <Root />
    </MantineProvider>
  </StrictMode>,
);
