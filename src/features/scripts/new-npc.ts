export interface NewNpc {
  name: string;
  /** `AUTO_ID` lets the client pick the next free id. */
  id: number;
  type: string;
  scripter: string;
  level: string;
  x: number;
  y: number;
}

/** The create dialog's fields as typed. */
export interface NpcForm {
  name: string;
  useAutoId: boolean;
  manualId: string;
  /** One of `NPC_TYPES` or `CUSTOM_TYPE`. */
  type: string;
  customType: string;
  scripter: string;
  level: string;
  x: string;
  y: string;
}

export const NPC_TYPES = ['OBJECT', 'DATABASE', 'CONTROL', 'EVENT'] as const;
export const CUSTOM_TYPE = 'CUSTOM';
const DEFAULT_TYPE = 'OBJECT';
const DEFAULT_LEVEL = 'onlinestartlocal.nw';
const DEFAULT_COORDINATE = 30;
const AUTO_ID = -1;

export const EMPTY_NPC_FORM: Readonly<NpcForm> = {
  name: '',
  useAutoId: true,
  manualId: '',
  type: DEFAULT_TYPE,
  customType: '',
  scripter: '',
  level: DEFAULT_LEVEL,
  x: String(DEFAULT_COORDINATE),
  y: String(DEFAULT_COORDINATE),
};

function numberOr(text: string, fallback: number): number {
  const value = parseFloat(text);
  return Number.isNaN(value) ? fallback : value;
}

export function toNewNpc(form: NpcForm): NewNpc {
  const type = form.type === CUSTOM_TYPE ? form.customType.trim() : form.type;
  return {
    name: form.name.trim(),
    id: form.useAutoId ? AUTO_ID : parseInt(form.manualId, 10) || AUTO_ID,
    type: type || DEFAULT_TYPE,
    scripter: form.scripter.trim(),
    level: form.level.trim() || DEFAULT_LEVEL,
    x: numberOr(form.x, DEFAULT_COORDINATE),
    y: numberOr(form.y, DEFAULT_COORDINATE),
  };
}
