import { useState } from 'react';
import type { LayerActions } from '../hooks/use-layers';
import type { Layer } from '../level/types';
import { Icon } from './Icon';

interface LayersTabProps {
  layers: readonly Layer[];
  activeLayer: number;
  onActivate: (index: number) => void;
  actions: LayerActions;
}

const layerName = (layer: Layer | undefined, index: number) => layer?.name || `Layer ${index}`;

/** Layers from top to bottom, the way they cover each other. */
export function LayersTab({ layers, activeLayer, onActivate, actions }: LayersTabProps) {
  return (
    <>
      <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
        <span className="font-medium text-sm">Layers</span>
        <button
          onClick={actions.add}
          title="Add layer"
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-800"
        >
          <Icon name="add" />
        </button>
      </div>
      <div className="flex-1 overflow-auto">
        {layers
          .map((layer, index) => (
            <LayerRow
              key={index}
              layer={layer}
              index={index}
              isActive={index === activeLayer}
              onActivate={onActivate}
              actions={actions}
            />
          ))
          .reverse()}
      </div>
      <div className="px-3 py-2 border-t border-slate-800 text-xs text-slate-500">
        Active: {layerName(layers[activeLayer], activeLayer)}
      </div>
    </>
  );
}

interface LayerRowProps {
  layer: Layer;
  index: number;
  isActive: boolean;
  onActivate: (index: number) => void;
  actions: LayerActions;
}

function LayerRow({ layer, index, isActive, onActivate, actions }: LayerRowProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const opacity = Math.round(layer.alpha * 100);

  return (
    <div
      onClick={() => onActivate(index)}
      className={`px-2 py-2 border-b border-slate-800 cursor-pointer ${
        isActive ? 'bg-emerald-600/10' : 'hover:bg-slate-800/50'
      }`}
    >
      <div className="flex items-center gap-1.5">
        <LayerButton
          icon={layer.visible ? 'visibility' : 'visibility_off'}
          title="Toggle visibility"
          className="text-base hover:text-white"
          onClick={() => actions.setDisplay(index, { visible: !layer.visible })}
        />
        {isRenaming ? (
          <LayerNameInput
            layer={layer}
            placeholder={`Layer ${index}`}
            onRename={(name) => actions.rename(index, name)}
            onClose={() => setIsRenaming(false)}
          />
        ) : (
          <span
            className={`text-sm flex-1 truncate ${isActive ? 'text-emerald-300' : ''}`}
            onDoubleClick={() => setIsRenaming(true)}
            title="Double-click to rename"
          >
            {layerName(layer, index)}
          </span>
        )}
        <LayerButton icon="arrow_upward" title="Move up" onClick={() => actions.move(index, 1)} />
        <LayerButton
          icon="arrow_downward"
          title="Move down"
          onClick={() => actions.move(index, -1)}
        />
        <LayerButton
          icon="delete"
          title={index === 0 ? 'Base layer' : 'Delete'}
          className="text-sm hover:text-red-400"
          disabled={index === 0}
          onClick={() => actions.remove(index)}
        />
      </div>
      <div className="flex items-center gap-2 mt-1 pl-6">
        <input
          type="range"
          min={0}
          max={100}
          value={opacity}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) =>
            actions.setDisplay(index, { alpha: Number(event.target.value) / 100 })
          }
          className="flex-1 h-1"
        />
        <span className="text-[10px] text-slate-500 w-8 text-right">{opacity}%</span>
      </div>
    </div>
  );
}

interface LayerButtonProps {
  icon: string;
  title: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
}

/** A button that does not also activate the layer it is on. */
function LayerButton(props: LayerButtonProps) {
  const { icon, title, className = 'text-sm hover:text-white', disabled, onClick } = props;
  return (
    <button
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      title={title}
      disabled={disabled}
      className="text-slate-500 disabled:opacity-20"
    >
      <Icon name={icon} className={className} />
    </button>
  );
}

interface LayerNameInputProps {
  layer: Layer;
  placeholder: string;
  onRename: (name: string) => void;
  onClose: () => void;
}

function LayerNameInput({ layer, placeholder, onRename, onClose }: LayerNameInputProps) {
  return (
    <input
      autoFocus
      defaultValue={layer.name ?? ''}
      placeholder={placeholder}
      className="text-sm flex-1 min-w-0 bg-slate-800 border border-emerald-500 rounded px-1 text-slate-100 outline-none"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') onClose();
      }}
      onBlur={(event) => {
        if (event.target.value !== (layer.name ?? '')) onRename(event.target.value);
        onClose();
      }}
    />
  );
}
