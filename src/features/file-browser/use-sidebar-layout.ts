import { useCallback, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { SidebarLayout } from './saved-state';
import { trackVerticalDrag } from './vertical-drag';

const COLLAPSED_HEIGHT_PX = 32;
const MIN_SECTION_HEIGHT_PX = 80;
/** Used until the sidebar has been laid out. */
const FALLBACK_SECTION_HEIGHT_PX = 200;

const DEFAULT_LAYOUT: SidebarLayout = {
  serverCollapsed: false,
  localCollapsed: false,
  serverHeight: null,
};

/** How the sidebar divides its height between the server and the local folder tree. */
export function useSidebarLayout(saved: SidebarLayout | undefined) {
  const [layout, setLayout] = useState(saved ?? DEFAULT_LAYOUT);
  const containerRef = useRef<HTMLDivElement>(null);
  const { serverCollapsed, localCollapsed, serverHeight } = layout;

  const halfHeight = useCallback(
    () =>
      containerRef.current
        ? Math.floor(containerRef.current.clientHeight / 2)
        : FALLBACK_SECTION_HEIGHT_PX,
    [],
  );

  const setServerCollapsed = useCallback(
    (collapsed: boolean) => setLayout((prev) => ({ ...prev, serverCollapsed: collapsed })),
    [],
  );

  const setLocalCollapsed = useCallback(
    (collapsed: boolean) => {
      setLayout((prev) => ({
        ...prev,
        localCollapsed: collapsed,
        serverHeight: collapsed ? prev.serverHeight : (prev.serverHeight ?? halfHeight()),
      }));
    },
    [halfHeight],
  );

  const startResize = (event: MouseEvent) => {
    const startHeight = serverHeight ?? halfHeight();
    trackVerticalDrag(event, (deltaY) => {
      const available = containerRef.current?.clientHeight;
      if (!available) return;
      const height = Math.min(
        available - MIN_SECTION_HEIGHT_PX,
        Math.max(MIN_SECTION_HEIGHT_PX, startHeight + deltaY),
      );
      setLayout((prev) => ({ ...prev, serverHeight: height }));
    });
  };

  return {
    layout,
    containerRef,
    setServerCollapsed,
    setLocalCollapsed,
    startResize,
    serverStyle: serverSectionStyle(layout),
    localStyle: { flex: localCollapsed ? `0 0 ${COLLAPSED_HEIGHT_PX}px` : '1 1 auto' },
    canResize: !serverCollapsed && !localCollapsed,
  };
}

function serverSectionStyle(layout: SidebarLayout): CSSProperties {
  if (layout.serverCollapsed) {
    return { flex: `0 0 ${COLLAPSED_HEIGHT_PX}px`, height: COLLAPSED_HEIGHT_PX };
  }
  if (layout.localCollapsed) return { flex: '1 1 auto' };
  if (layout.serverHeight === null) return { flex: '1 1 50%' };
  return { flex: '0 0 auto', height: layout.serverHeight };
}

export type SidebarState = ReturnType<typeof useSidebarLayout>;
