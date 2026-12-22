import { type EntityRef } from '../level/entities';
import type { Baddy, LevelData, Link, NpcData } from '../level/types';
import {
  entityBounds,
  npcHints,
  npcImageName,
  npcImagePart,
  type LevelImages,
  type PixelRect,
} from './entity-geometry';

/** Where a level's top-left corner is on the canvas, and its scale. */
export interface ViewTransform {
  x: number;
  y: number;
  zoom: number;
}

const SELECTION_COLOR = '#22c55e';
const SHAPE_COLOR = '#fbbf24';
const MIN_TEXT_ZOOM = 0.75;
const MIN_NPC_LABEL_ZOOM = 0.5;
const MAX_NPC_LABEL_LENGTH = 16;

function toCanvas(rect: PixelRect, view: ViewTransform): PixelRect {
  return {
    x: view.x + rect.x * view.zoom,
    y: view.y + rect.y * view.zoom,
    width: rect.width * view.zoom,
    height: rect.height * view.zoom,
  };
}

function drawLabel(
  context: CanvasRenderingContext2D,
  text: string,
  color: string,
  x: number,
  y: number,
  zoom: number,
): void {
  context.fillStyle = color;
  context.font = `${Math.max(9, Math.round(10 * Math.min(zoom, 2)))}px system-ui`;
  context.fillText(text, x, y);
}

function strokeInside(
  context: CanvasRenderingContext2D,
  { x, y, width, height }: PixelRect,
  color: string,
  lineWidth: number,
  inset = 0.5,
): void {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
}

function drawLink(
  context: CanvasRenderingContext2D,
  link: Link,
  box: PixelRect,
  zoom: number,
  isSelected: boolean,
): void {
  context.fillStyle = 'rgba(56, 189, 248, 0.18)';
  context.fillRect(box.x, box.y, box.width, box.height);
  context.setLineDash([4, 4]);
  strokeInside(context, box, isSelected ? SELECTION_COLOR : '#38bdf8', 1.5);
  if (zoom >= MIN_TEXT_ZOOM) {
    drawLabel(context, `→ ${link.dest}`, '#bae6fd', box.x + 3, box.y + 11, zoom);
  }
}

/** A speech bubble with two lines of text. */
function drawSign(context: CanvasRenderingContext2D, box: PixelRect, isSelected: boolean): void {
  const { x, y, width, height } = box;
  context.fillStyle = 'rgba(250, 204, 21, 0.85)';
  context.fillRect(x + 1, y + 1, width - 2, height - 4);
  context.beginPath();
  context.moveTo(x + width * 0.3, y + height - 4);
  context.lineTo(x + width * 0.5, y + height);
  context.lineTo(x + width * 0.5, y + height - 4);
  context.closePath();
  context.fill();
  strokeInside(context, box, isSelected ? SELECTION_COLOR : '#a16207', 1);
  if (width >= 12) {
    const lineHeight = Math.max(1, Math.floor(height * 0.18));
    context.fillStyle = '#000';
    context.fillRect(x + 3, y + 3, width - 6, lineHeight);
    context.fillRect(x + 3, y + 3 + lineHeight * 2, width - 8, lineHeight);
  }
}

function drawChest(context: CanvasRenderingContext2D, box: PixelRect, isSelected: boolean): void {
  const { x, y, width, height } = box;
  context.fillStyle = 'rgba(180, 83, 9, 0.85)';
  context.fillRect(x + 2, y + 2, width - 4, height - 4);
  strokeInside(context, box, isSelected ? SELECTION_COLOR : '#78350f', 1.5, 1.5);
  context.fillStyle = '#fde68a';
  context.fillRect(x + width / 2 - 1, y + height / 2 - 1, 2, 2);
}

function drawBaddy(
  context: CanvasRenderingContext2D,
  baddy: Baddy,
  box: PixelRect,
  zoom: number,
  isSelected: boolean,
): void {
  context.fillStyle = 'rgba(239, 68, 68, 0.6)';
  context.fillRect(box.x + 2, box.y + 2, box.width - 4, box.height - 4);
  strokeInside(context, box, isSelected ? SELECTION_COLOR : '#991b1b', 1.5, 1.5);
  if (zoom >= MIN_TEXT_ZOOM) {
    drawLabel(context, `B${baddy.type}`, '#fff', box.x + 4, box.y + 12, zoom);
  }
}

/** A figure in a tinted box, for NPCs whose image is missing or still loading. */
function drawNpcPlaceholder(
  context: CanvasRenderingContext2D,
  imageName: string,
  box: PixelRect,
  zoom: number,
  isSelected: boolean,
): void {
  context.fillStyle = 'rgba(168, 85, 247, 0.25)';
  context.fillRect(box.x, box.y, box.width, box.height);
  strokeInside(context, box, isSelected ? SELECTION_COLOR : '#a855f7', 1.5);

  const size = Math.min(box.width, box.height);
  const centerX = box.x + box.width / 2;
  const top = box.y + (box.height - size) / 2;
  context.fillStyle = 'rgba(233, 213, 255, 0.55)';
  context.beginPath();
  context.arc(centerX, top + size * 0.42, size * 0.13, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.ellipse(centerX, top + size * 0.88, size * 0.24, size * 0.28, 0, Math.PI, Math.PI * 2);
  context.fill();

  if (zoom >= MIN_NPC_LABEL_ZOOM) {
    const label =
      imageName.length > MAX_NPC_LABEL_LENGTH
        ? `${imageName.slice(0, MAX_NPC_LABEL_LENGTH - 1)}…`
        : imageName || 'NPC';
    drawLabel(context, label, '#f5f3ff', box.x + 3, box.y + 11, zoom);
  }
}

function drawNpc(
  context: CanvasRenderingContext2D,
  npc: NpcData,
  images: LevelImages,
  box: PixelRect,
  zoom: number,
  isSelected: boolean,
): void {
  const imageName = npcImageName(npc);
  const image = images.get(imageName);
  if (image) {
    const part = npcImagePart(npc, image);
    context.drawImage(
      image,
      part.x,
      part.y,
      part.width,
      part.height,
      box.x,
      box.y,
      box.width,
      box.height,
    );
  } else {
    drawNpcPlaceholder(context, imageName, box, zoom, isSelected);
  }

  if (!isSelected) return;
  context.setLineDash([4, 3]);
  strokeInside(context, box, SELECTION_COLOR, 2, -1.5);
  const { shape } = npcHints(npc);
  if (shape) {
    const shapeBox = { ...box, width: shape.width * zoom, height: shape.height * zoom };
    context.setLineDash([5, 4]);
    strokeInside(context, shapeBox, SHAPE_COLOR, 1.5);
  }
}

export function drawEntity(
  context: CanvasRenderingContext2D,
  level: LevelData,
  ref: EntityRef,
  images: LevelImages,
  view: ViewTransform,
  isSelected: boolean,
): void {
  const box = toCanvas(entityBounds(level, ref, images), view);
  context.save();
  switch (ref.kind) {
    case 'link':
      drawLink(context, level.links[ref.index], box, view.zoom, isSelected);
      break;
    case 'sign':
      drawSign(context, box, isSelected);
      break;
    case 'chest':
      drawChest(context, box, isSelected);
      break;
    case 'baddy':
      drawBaddy(context, level.baddies[ref.index], box, view.zoom, isSelected);
      break;
    case 'npc':
      drawNpc(context, level.npcs[ref.index], images, box, view.zoom, isSelected);
      break;
  }
  context.restore();
}
