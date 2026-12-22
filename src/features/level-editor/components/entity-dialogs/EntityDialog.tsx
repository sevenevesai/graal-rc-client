import type { EntityDialogState } from '../../hooks/use-entity-editing';
import type { Entity } from '../../level/entities';
import { BaddyDialog } from './BaddyDialog';
import { ChestDialog } from './ChestDialog';
import { LinkDialog } from './LinkDialog';
import { NpcDialog } from './NpcDialog';
import { SignDialog } from './SignDialog';

interface EntityDialogProps {
  dialog: EntityDialogState;
  onSave: (entity: Entity) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function EntityDialog({ dialog, ...actions }: EntityDialogProps) {
  const { level } = dialog.cell;
  const { kind, index } = dialog.ref;
  switch (kind) {
    case 'link':
      return level.links[index] && <LinkDialog entity={level.links[index]} {...actions} />;
    case 'sign':
      return level.signs[index] && <SignDialog entity={level.signs[index]} {...actions} />;
    case 'npc':
      return level.npcs[index] && <NpcDialog entity={level.npcs[index]} {...actions} />;
    case 'chest':
      return level.chests[index] && <ChestDialog entity={level.chests[index]} {...actions} />;
    case 'baddy':
      return level.baddies[index] && <BaddyDialog entity={level.baddies[index]} {...actions} />;
  }
}
