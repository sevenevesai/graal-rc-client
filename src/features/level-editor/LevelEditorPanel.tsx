import { useCallback, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { CellSaveDialog } from './components/CellSaveDialog';
import { CellsTab } from './components/CellsTab';
import { EditorHeader } from './components/EditorHeader';
import { EditorToolbar } from './components/EditorToolbar';
import { EntitiesTab } from './components/EntitiesTab';
import { EntityDialog } from './components/entity-dialogs/EntityDialog';
import { Icon } from './components/Icon';
import { LayersTab } from './components/LayersTab';
import { LevelCanvas } from './components/LevelCanvas';
import { PresetsTab } from './components/PresetsTab';
import { ServerFileDialog } from './components/ServerFileDialog';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { TilesetTab } from './components/TilesetTab';
import type { LevelEditorSavedState } from './hooks/saved-state';
import { useLevelEditor } from './hooks/use-level-editor';
import { usePredefinedObjects } from './hooks/use-predefined-objects';
import type { Brush } from './level/brush';
import { countEntities } from './level/entities';
import { createEmptyLevel } from './level/types';
import { TileDefsPanel } from './tile-defs-panel/TileDefsPanel';

export type { LevelEditorSavedState };

interface LevelEditorPanelProps {
  onBack: () => void;
  /** The open level. A new object with another path opens that level. */
  savedState?: LevelEditorSavedState;
  onStateChange?: (state: LevelEditorSavedState) => void;
  /** Open the level a link leads to. */
  onFollowLink?: (levelPath: string) => void;
  serverName?: string;
  /** Scripts, and so tile definitions made by them, can only be loaded from the NPC-Server. */
  ncConnected?: boolean;
}

type TabId = 'tileset' | 'layers' | 'entities' | 'presets' | 'tiledefs' | 'cells';

const NO_LEVEL = createEmptyLevel();
const isLevelFile = (fileName: string) => fileName.toLowerCase().endsWith('.nw');

/** Visual editor for `.nw` levels. Neighbouring levels are shown and edited as one map. */
export function LevelEditorPanel({
  onBack,
  savedState,
  onStateChange,
  onFollowLink,
  serverName = '',
  ncConnected = false,
}: LevelEditorPanelProps) {
  const editor = useLevelEditor({ savedState, onStateChange, onFollowLink, serverName });
  const presets = usePredefinedObjects();
  const [activeTab, setActiveTab] = useState<TabId>('tileset');
  const [isOpening, setIsOpening] = useState(false);
  const [isConfirmingReload, setIsConfirmingReload] = useState(false);

  const { focusedCell, cells, dirtyCells, tiles, entities, saving, tileset, tileDefs } = editor;
  const level = focusedCell?.level ?? NO_LEVEL;
  const { selection } = entities;
  const shownTileset = focusedCell?.tileset ?? tileset.base?.image ?? null;

  const { paintWith } = tiles;
  const pickPreset = useCallback(
    (brush: Brush) => {
      paintWith(brush);
      setActiveTab('tileset');
    },
    [paintWith],
  );

  const reload = () => {
    setIsConfirmingReload(false);
    if (focusedCell) void editor.openFromServer(focusedCell.path);
  };

  const tabs: SidebarTab<TabId>[] = [
    {
      id: 'tileset',
      icon: 'grid_view',
      label: 'Tileset',
      content: (
        <TilesetTab
          base={tileset.base}
          focusedCell={focusedCell}
          brush={tiles.brush}
          onPick={tiles.chooseFromTileset}
        />
      ),
    },
    {
      id: 'layers',
      icon: 'layers',
      label: 'Layers',
      content: (
        <LayersTab
          layers={level.layers}
          activeLayer={tiles.activeLayer}
          onActivate={tiles.setActiveLayer}
          actions={editor.layers}
        />
      ),
    },
    {
      id: 'entities',
      icon: 'category',
      label: `Entities (${countEntities(level)})`,
      content: (
        <EntitiesTab
          level={level}
          selected={selection && selection.cellKey === focusedCell?.key ? selection.ref : null}
          onAdd={editor.addEntity}
          onSelect={(ref) => focusedCell && entities.select(focusedCell, ref)}
          onEdit={(ref) => focusedCell && entities.edit(focusedCell, ref)}
          onDelete={(ref) => focusedCell && entities.remove(focusedCell, ref)}
        />
      ),
    },
    {
      id: 'tiledefs',
      icon: 'tune',
      label: 'TileDefs',
      content: (
        <TileDefsPanel
          levelName={focusedCell?.key ?? ''}
          tileset={shownTileset}
          serverName={serverName}
          isNcConnected={ncConnected}
          primary={tileset.primary}
          onPrimaryChange={tileset.setPrimary}
          script={tileDefs.weapon}
          onScriptChange={tileDefs.setWeapon}
          overlays={tileDefs.overlays}
          onOverlaysChange={tileDefs.setOverlays}
          registerImage={tileDefs.registerImage}
        />
      ),
    },
    {
      id: 'cells',
      icon: 'view_compact',
      label: cells.size > 1 ? `Cells (${cells.size})` : 'Cells',
      content: (
        <CellsTab
          cells={cells}
          focusedKey={focusedCell?.key}
          dirtyCount={dirtyCells.length}
          onPick={editor.centerOnCell}
        />
      ),
    },
  ];
  if (presets.length > 0) {
    tabs.splice(3, 0, {
      id: 'presets',
      icon: 'view_module',
      label: 'Presets',
      content: <PresetsTab categories={presets} tileset={shownTileset} onPick={pickPreset} />,
    });
  }

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <EditorHeader
        focusedCell={focusedCell}
        cellCount={cells.size}
        dirtyCount={dirtyCells.length}
        isSaving={saving.isSaving}
        onBack={onBack}
        onOpen={() => setIsOpening(true)}
        onSave={saving.save}
        onExport={editor.exportPng}
        onReload={() => (dirtyCells.length > 0 ? setIsConfirmingReload(true) : reload())}
      />
      {editor.error && (
        <div className="px-3 py-1.5 bg-red-900/40 border-b border-red-800 text-red-200 text-sm flex items-center gap-2">
          <Icon name="error_outline" />
          <span className="flex-1">{editor.error}</span>
          <button onClick={editor.dismissError} className="text-red-300 hover:text-white">
            ✕
          </button>
        </div>
      )}
      <EditorToolbar
        tiles={tiles}
        cursorTile={editor.pointer.cursorTile}
        showGrid={editor.showGrid}
        onShowGridChange={editor.setShowGrid}
        visibility={editor.visibility}
        onVisibilityChange={editor.setVisibility}
      />
      <div className="flex flex-1 min-h-0">
        <LevelCanvas
          canvasRef={editor.canvasRef}
          pointer={editor.pointer}
          zoom={editor.zoom}
          onResetView={editor.resetView}
        />
        <Sidebar tabs={tabs} activeTab={activeTab} onActivate={setActiveTab} />
      </div>

      {entities.dialog && (
        <EntityDialog
          dialog={entities.dialog}
          onSave={entities.saveDialog}
          onDelete={entities.removeFromDialog}
          onCancel={entities.cancelDialog}
        />
      )}
      {saving.isChoosingCells && (
        <CellSaveDialog
          cells={dirtyCells}
          focusedKey={focusedCell?.key ?? ''}
          onSave={(chosen) => void saving.saveCells(chosen)}
          onCancel={saving.cancelChoice}
        />
      )}
      {isOpening && (
        <ServerFileDialog
          title="Open level"
          icon="folder_open"
          fileIcon="map"
          initialFolder="levels"
          accepts={isLevelFile}
          onPick={(path) => {
            setIsOpening(false);
            void editor.openFromServer(path);
          }}
          onClose={() => setIsOpening(false)}
        />
      )}
      <ConfirmDialog
        isOpen={isConfirmingReload}
        title="Reload level"
        message={`There are unsaved edits in ${dirtyCells.length} cell(s). Reload from the server and discard them?`}
        confirmText="Discard & reload"
        danger
        onConfirm={reload}
        onCancel={() => setIsConfirmingReload(false)}
      />
    </div>
  );
}
