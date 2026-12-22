import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Camera } from '../render/camera';
import { renderScene, type LevelScene } from '../render/level-renderer';

interface SceneRenderer {
  drawScene: (scene: LevelScene) => void;
  /** Draw the last scene again, for changes that do not render React, such as panning. */
  redraw: () => void;
}

/** Draws on the canvas, and keeps it as large as its parent element. */
export function useSceneRenderer(
  canvasRef: RefObject<HTMLCanvasElement>,
  camera: Camera,
): SceneRenderer {
  const sceneRef = useRef<LevelScene | null>(null);

  const redraw = useCallback(() => {
    const context = canvasRef.current?.getContext('2d');
    if (context && sceneRef.current) renderScene(context, sceneRef.current, camera);
  }, [canvasRef, camera]);

  const drawScene = useCallback(
    (scene: LevelScene) => {
      sceneRef.current = scene;
      redraw();
    },
    [redraw],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;
    const fitToContainer = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      redraw();
    };
    fitToContainer();
    const observer = new ResizeObserver(fitToContainer);
    observer.observe(container);
    return () => observer.disconnect();
  }, [canvasRef, redraw]);

  return { drawScene, redraw };
}
