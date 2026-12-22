interface FileTypeStyle {
  readonly color: string;
  readonly icon: string;
  readonly label: string;
}

const LEVEL = { color: 'text-info', icon: 'map', label: 'Level' };
const IMAGE = { color: 'text-emerald-500 hover:text-emerald-400', icon: 'image', label: 'Image' };
const SCRIPT = { color: 'text-purple-500 hover:text-purple-400', icon: 'code', label: 'Script' };
const AUDIO = { color: 'text-pink-500 hover:text-pink-400', icon: 'audio_file', label: 'Audio' };
const UNKNOWN = {
  color: 'text-gray-400 hover:text-gray-300',
  icon: 'insert_drive_file',
  label: 'File',
};

const STYLES: Readonly<Record<string, FileTypeStyle>> = {
  nw: LEVEL,
  graal: LEVEL,
  zelda: LEVEL,
  gmap: { color: 'text-cyan-500 hover:text-cyan-400', icon: 'grid_on', label: 'Map' },
  png: IMAGE,
  gif: IMAGE,
  jpg: IMAGE,
  jpeg: IMAGE,
  bmp: IMAGE,
  mng: IMAGE,
  gs1: SCRIPT,
  gs2: SCRIPT,
  txt: SCRIPT,
  gani: { color: 'text-warning', icon: 'animation', label: 'Animation' },
  wav: AUDIO,
  mp3: AUDIO,
  ogg: AUDIO,
  mid: AUDIO,
  midi: AUDIO,
};

export function fileTypeStyle(extension: string): FileTypeStyle {
  return STYLES[extension.toLowerCase()] ?? UNKNOWN;
}
