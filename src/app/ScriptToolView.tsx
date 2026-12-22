import { useMemo } from 'react';
import type { ScriptKind } from '../../shared/scripts';
import { ClassesPanel, type ClassesPanelCachedState } from '../features/scripts/ClassesPanel';
import { NPCsPanel, type NpcsPanelCachedState } from '../features/scripts/NpcsPanel';
import { ScriptEditorPanel, type ScriptEditorProps } from '../features/scripts/ScriptEditorPanel';
import { WeaponsPanel, type WeaponsPanelCachedState } from '../features/scripts/WeaponsPanel';
import type { AppSettings } from '../features/settings/app-settings';
import { withFlagsText } from './scripts/npc-flags';
import { findTab, type ScriptTab } from './scripts/script-tabs';
import type { OpenScripts } from './scripts/use-open-scripts';
import type { ScriptTabsState } from './scripts/use-script-tabs';
import type { ScriptToolId } from './tools';

interface ScriptListStates {
  readonly weapons: WeaponsPanelCachedState;
  readonly classes: ClassesPanelCachedState;
  readonly npcs: NpcsPanelCachedState;
}

export const INITIAL_LIST_STATES: ScriptListStates = {
  weapons: { searchQuery: '', scrollTop: 0 },
  classes: { searchQuery: '', scrollTop: 0 },
  npcs: { searchQuery: '', filterType: 'all', scrollTop: 0 },
};

interface ScriptToolViewProps {
  readonly tool: ScriptToolId;
  readonly scripts: OpenScripts;
  readonly settings: AppSettings;
  /** Search and scroll position of each list, kept while a script or another tool is shown. */
  readonly listStates: ScriptListStates;
  readonly onListStatesChange: (changed: Partial<ScriptListStates>) => void;
}

/** A script tool: the active tab's editor, or the list of all scripts. */
export function ScriptToolView({
  tool,
  scripts,
  settings,
  listStates,
  onListStatesChange,
}: ScriptToolViewProps) {
  const { weapons, classes, npcs } = scripts;

  switch (tool) {
    case 'weapons': {
      const weapon = weapons.active !== null && findTab(weapons, weapons.active);
      if (weapon) {
        return <ScriptEditor kind="weapon" tab={weapon} tabs={weapons} settings={settings} />;
      }
      return (
        <WeaponsPanel
          openWeapons={weapons.tabs}
          onOpenWeapon={({ name }) => void scripts.openByName('weapon', name)}
          onSelectWeapon={weapons.select}
          onCloseWeapon={(name) => void weapons.close(name)}
          cachedState={listStates.weapons}
          onStateChange={(state) => onListStatesChange({ weapons: state })}
        />
      );
    }
    case 'classes': {
      const cls = classes.active !== null && findTab(classes, classes.active);
      if (cls) return <ScriptEditor kind="class" tab={cls} tabs={classes} settings={settings} />;
      return (
        <ClassesPanel
          openClasses={classes.tabs}
          onOpenClass={({ name }) => void scripts.openByName('class', name)}
          onSelectClass={classes.select}
          onCloseClass={(name) => void classes.close(name)}
          cachedState={listStates.classes}
          onStateChange={(state) => onListStatesChange({ classes: state })}
        />
      );
    }
    case 'npcs': {
      const npc = npcs.active !== null && findTab(npcs, npcs.active);
      if (npc) {
        const { name } = npc;
        return (
          <ScriptEditor
            kind="npc"
            tab={npc}
            tabs={npcs}
            settings={settings}
            viewMode={npc.viewMode}
            onViewModeChange={(viewMode) => npcs.change(name, (tab) => ({ ...tab, viewMode }))}
            flags={npc.flags}
            flagsLoaded={npc.flagsLoaded}
            flagsModified={npc.flagsModified}
            onFlagsChange={(flags) => npcs.change(name, (tab) => withFlagsText(tab, flags))}
            onSaveFlags={(flags) => scripts.saveNpcFlags(name, flags)}
            flagsViewState={npc.flagsViewState}
            onFlagsViewStateChange={(flagsViewState) =>
              npcs.change(name, (tab) => ({ ...tab, flagsViewState }))
            }
          />
        );
      }
      return (
        <NPCsPanel
          openNPCs={npcs.tabs}
          onOpenNPC={(info, options) => void scripts.openNpc(info, options)}
          onSelectNPC={npcs.select}
          onCloseNPC={(name) => void npcs.close(name)}
          cachedState={listStates.npcs}
          onStateChange={(state) => onListStatesChange({ npcs: state })}
        />
      );
    }
  }
}

interface ScriptEditorViewProps<T extends ScriptTab> extends Omit<
  ScriptEditorProps,
  'scriptName' | 'scriptType' | 'editorSettings'
> {
  readonly kind: ScriptKind;
  readonly tab: T;
  readonly tabs: Pick<ScriptTabsState<T>, 'change' | 'close' | 'edit' | 'save'>;
  readonly settings: AppSettings;
}

function ScriptEditor<T extends ScriptTab>({
  kind,
  tab,
  tabs,
  settings,
  ...flagProps
}: ScriptEditorViewProps<T>) {
  const { name } = tab;
  const {
    editorFontSize: fontSize,
    editorTabSize: tabSize,
    editorMinimap: minimap,
    editorLineNumbers: lineNumbers,
    editorWordWrap: wordWrap,
    editorFontFamily: fontFamily,
  } = settings;
  const editorSettings = useMemo(
    () => ({ fontSize, tabSize, minimap, lineNumbers, wordWrap, fontFamily }),
    [fontSize, tabSize, minimap, lineNumbers, wordWrap, fontFamily],
  );

  return (
    <ScriptEditorPanel
      key={name}
      scriptName={name}
      scriptType={kind}
      initialScript={tab.script}
      originalScript={tab.serverScript}
      weaponImage={tab.image}
      onSave={(script, image) => tabs.save(name, script, image)}
      onChange={(script) => tabs.edit(name, script)}
      onClose={() => void tabs.close(name)}
      viewState={tab.viewState}
      onViewStateChange={(viewState) => tabs.change(name, (current) => ({ ...current, viewState }))}
      editorSettings={editorSettings}
      {...flagProps}
    />
  );
}
