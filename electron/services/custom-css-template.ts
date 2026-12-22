export const CUSTOM_CSS_TEMPLATE = `/*
 * Graal RC - Custom CSS
 * ====================
 *
 * This file lets you customize the look and feel of the RC app.
 * Changes are applied live — save this file to see updates instantly.
 *
 * This stylesheet loads AFTER all built-in styles, so your rules
 * take priority. Use CSS variables for simple theming, or write
 * raw selectors for precise control.
 *
 * Tip: Press Ctrl+Shift+I in the app to open DevTools and
 *      inspect elements to find the right selectors.
 *
 * ── Available CSS Variables ──────────────────────────────────
 */


/* ── Colors ─────────────────────────────────────────────────── */

/* Accent / brand color (buttons, active states, highlights) */
/* --accent: #22c55e; */
/* --accent-dark: #16a34a; */

/* Background (main app background behind panels) */
/* --bg: #0f172a;              dark mode default  */
/* --bg: #f3f4f6;              light mode default */

/* Surface (raised elements: panel headers, cards, dialogs, menus) */
/* --surface: #1e293b;         dark mode default  */
/* --surface: #ffffff;         light mode default */

/* Surface inset (inputs, chips, segmented controls, selected rows) */
/* --surface-inset: #334155;   dark mode default  */
/* --surface-inset: #f3f4f6;   light mode default */

/* Hover background (rows, icon buttons, menu items) */
/* --hover: #334155;           dark mode default  */
/* --hover: #f3f4f6;           light mode default */

/* Console / terminal background */
/* --console-bg: #111111; */

/* Text */
/* --text-primary: #e2e8f0;    dark mode default  */
/* --text-primary: #1e293b;    light mode default */
/* --text-secondary: #94a3b8;  dark mode default  */
/* --text-secondary: #64748b;  light mode default */

/* Borders (dividers, card outlines) */
/* --border: #334155;          dark mode default  */
/* --border: #e5e7eb;          light mode default */

/* Input borders (text fields, selects, textareas) */
/* --border-input: #475569;    dark mode default  */
/* --border-input: #d1d5db;    light mode default */


/* ── Layout ─────────────────────────────────────────────────── */

/* Sidebar background (defaults to --surface) */
/* --sidebar-bg: var(--surface); */

/* Scrollbar thumb color */
/* --scrollbar-thumb: #4b5563; */

/* Border radius for panels and cards */
/* --panel-radius: 0.5rem; */


/* ── Typography ─────────────────────────────────────────────── */

/* UI font (menus, labels) */
/* --ui-font: 'Inter', system-ui, sans-serif; */


/* ── Accent / Semantic Colors ───────────────────────────────
 *
 * Each of these is a single hue used everywhere that color appears.
 * Soft callout backgrounds and borders are derived from it via
 * opacity (e.g. bg-danger/10), so setting the base recolors the
 * whole family. Defaults differ per mode (deeper in light, brighter
 * in dark) for legible contrast.
 *
 * Note: these double as the app's type/accent palette — e.g. the
 * "info" blue also tints file-type icons, the active tab, selection
 * highlights and progress bars; "warning" amber also marks RC
 * players, GANI/NPC file types and unsaved-change dots. Theming one
 * moves all of its uses together.
 */

/* Danger / error / delete (red) */
/* --danger: #f87171;          dark mode default  */
/* --danger: #dc2626;          light mode default */

/* Success / confirm (green) */
/* --success: #4ade80;         dark mode default  */
/* --success: #16a34a;         light mode default */

/* Warning / RC / file-type accent (amber) */
/* --warning: #fbbf24;         dark mode default  */
/* --warning: #d97706;         light mode default */

/* Info / link / file-type / selection accent (blue) */
/* --info: #60a5fa;            dark mode default  */
/* --info: #2563eb;            light mode default */


/* ── Stable Selectors ───────────────────────────────────────
 *
 * Target layout regions with data attributes:
 *
 *   [data-region="app"]           Root container
 *   [data-region="titlebar"]      Window title bar
 *   [data-region="header"]        Server info header
 *   [data-region="tabs"]          Tab navigation bar
 *   [data-region="content"]       Main content area
 *   [data-region="sidebar"]       Right sidebar
 *
 * Target panels with:
 *
 *   [data-panel="chat"]           RC Chat
 *   [data-panel="players"]        Players list
 *   [data-panel="server-options"] Server Options
 *   [data-panel="server-flags"]   Server Flags
 *   [data-panel="folder-config"]  Folder Config
 *   [data-panel="file-browser"]   File Browser
 *   [data-panel="weapons"]        Weapons list
 *   [data-panel="classes"]        Classes list
 *   [data-panel="npcs"]           NPCs list
 *   [data-panel="sync"]           Server Sync
 *   [data-panel="automation"]     Automation
 *   [data-panel="backup"]         Backup
 *   [data-panel="script-editor"]  Script editor
 *
 * ─────────────────────────────────────────────────────────────
 */


/* ── Example: Dark purple theme ─────────────────────────────── */

/*
.dark {
    --accent: #8b5cf6;
    --accent-dark: #7c3aed;
    --bg: #1a1025;
    --surface: #2d1f42;
    --surface-inset: #3a2954;
    --console-bg: #0f0a18;
    --border: #4a3566;
    --border-input: #5a4080;
    --hover: #3a2954;
    --text-primary: #e8e0f0;
    --text-secondary: #a89bc2;
}
*/


/* ── Your custom styles below ───────────────────────────────── */

`;
