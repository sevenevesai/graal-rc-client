const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set(['png', 'gif', 'jpg', 'jpeg', 'bmp', 'mng']);

const ICONS: Readonly<Record<string, string>> = {
  nw: 'map',
  gmap: 'grid_on',
  txt: 'description',
  gs2: 'code',
  png: 'image',
  gif: 'gif',
  jpg: 'image',
  jpeg: 'image',
  wav: 'audio_file',
  mp3: 'audio_file',
  gani: 'animation',
  graal: 'person',
};

const ICON_COLORS: Readonly<Record<string, string>> = {
  nw: 'text-info',
  gmap: 'text-info',
  png: 'text-emerald-500',
  gif: 'text-emerald-500',
};

const EDITOR_LANGUAGES: Readonly<Record<string, string>> = {
  js: 'javascript',
  ts: 'typescript',
  json: 'json',
  xml: 'xml',
  html: 'html',
  css: 'css',
  md: 'markdown',
  gs2: 'gs2',
  gs1: 'gs2',
};

const IMAGE_MIME_TYPES: Readonly<Record<string, string>> = {
  gif: 'image/gif',
  bmp: 'image/bmp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export const isImage = (name: string) => IMAGE_EXTENSIONS.has(fileExtension(name));
export const isAnimation = (name: string) => fileExtension(name) === 'gani';
export const isLevel = (name: string) => fileExtension(name) === 'nw';
export const isPreviewable = (name: string) => isImage(name) || isAnimation(name);

export const fileIcon = (name: string) => ICONS[fileExtension(name)] ?? 'insert_drive_file';
export const fileIconColor = (name: string) =>
  ICON_COLORS[fileExtension(name)] ?? 'text-gray-400 dark:text-slate-500';

export const editorLanguage = (name: string) =>
  EDITOR_LANGUAGES[fileExtension(name)] ?? 'plaintext';

export function imageDataUrl(name: string, base64: string): string {
  return `data:${IMAGE_MIME_TYPES[fileExtension(name)] ?? 'image/png'};base64,${base64}`;
}
