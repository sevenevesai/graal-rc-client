import { useEffect, useState } from 'react';
import { SwitchServerModal } from '../features/connect/SwitchServerModal';
import { useStableCallback } from '../lib/use-stable-callback';
import type { ServerInfo } from '../../shared/server';
import type { AppState } from './use-app-state';

/** F8 opens the server switcher. It stays on screen while the switch is under way. */
export function ServerSwitcher({ app }: { app: AppState }) {
  const { phase, servers, serverName, loadServers } = app.connection;
  const switchingTo = phase.name === 'switching' ? phase.to : null;
  const [isOpen, setIsOpen] = useState(false);
  const close = useStableCallback(() => setIsOpen(false));

  const switchTo = useStableCallback((server: ServerInfo) => {
    setIsOpen(false);
    void app.switchServer(server);
  });

  useEffect(() => {
    const toggle = (e: KeyboardEvent) => {
      if (e.key !== 'F8' || switchingTo !== null) return;
      e.preventDefault();
      setIsOpen((prev) => !prev);
    };
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, [switchingTo]);

  if (!isOpen && switchingTo === null) return null;
  return (
    <SwitchServerModal
      servers={servers}
      currentServer={serverName}
      switchingTo={switchingTo}
      onSwitch={switchTo}
      onRefresh={loadServers}
      onClose={close}
    />
  );
}
