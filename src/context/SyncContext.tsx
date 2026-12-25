import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState as RNAppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppData, useLastLocalChangeAt } from './AppDataContext';
import {
  DEFAULT_LAN_SYNC_PORT,
  type LanPairingPayload,
  type LanSyncActionResult,
  type LanSyncConfig,
  type LanSyncConflict,
  type SyncConnectionState,
} from '../types/sync';
import {
  computeWorkspaceContentHash,
  parsePairingQrPayload,
  probeDesktopHosts,
  pullDesktopState,
  pushMobileState,
  sanitizeHostInput,
  summarizeLocalWorkspace,
} from '../services/lanSyncService';

const SYNC_CONFIG_STORAGE_KEY = 'zpro_mobile_lan_sync_config_v1';
const SYNC_CLIENT_ID_KEY = 'zpro_mobile_lan_client_id_v1';

export interface SyncContextValue {
  config: LanSyncConfig | null;
  isPaired: boolean;
  syncState: SyncConnectionState;
  lastError: string | null;
  pendingConflict: LanSyncConflict | null;
  isHydrated: boolean;

  pairFromQrString: (rawQr: string) => Promise<LanSyncActionResult>;
  pairManually: (params: {
    host: string;
    port: number;
    token: string;
  }) => Promise<LanSyncActionResult>;
  testConnection: () => Promise<LanSyncActionResult>;
  syncNow: () => Promise<LanSyncActionResult>;
  pullFromDesktop: () => Promise<LanSyncActionResult>;
  pushToDesktop: (force?: boolean) => Promise<LanSyncActionResult>;
  resolveConflict: (choice: 'desktop' | 'mobile' | 'cancel') => Promise<LanSyncActionResult>;
  setAutoSync: (enabled: boolean) => Promise<void>;
  unpair: () => Promise<void>;
  clearError: () => void;
}

const SyncContext = createContext<SyncContextValue | null>(null);

function generateClientId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `zpro-mob-${Date.now().toString(36)}-${rand}`;
}

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    isLoaded,
    getMobileTrackerSnapshot,
    applyRemoteSyncBundle,
  } = useAppData();
  const lastLocalChangeAt = useLastLocalChangeAt();

  const [config, setConfig] = useState<LanSyncConfig | null>(null);
  const [clientId, setClientId] = useState<string>('zpro-mob-default');
  const [isHydrated, setIsHydrated] = useState(false);
  const [syncState, setSyncState] = useState<SyncConnectionState>('offline');
  const [lastError, setLastError] = useState<string | null>(null);
  const [pendingConflict, setPendingConflict] = useState<LanSyncConflict | null>(null);

  const isSyncingRef = useRef(false);
  const suppressAutoSyncUntilRef = useRef(0);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPendingAutoSync = useCallback(() => {
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
  }, []);

  const markRemoteApplyCooldown = useCallback(() => {
    cancelPendingAutoSync();
    suppressAutoSyncUntilRef.current = Date.now() + 2600;
  }, [cancelPendingAutoSync]);

  const persistConfig = useCallback(async (next: LanSyncConfig | null) => {
    setConfig(next);
    if (next) {
      await AsyncStorage.setItem(SYNC_CONFIG_STORAGE_KEY, JSON.stringify(next));
    } else {
      await AsyncStorage.removeItem(SYNC_CONFIG_STORAGE_KEY);
    }
  }, []);

  // Hydrate persisted pairing config & stable client ID
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let cid = await AsyncStorage.getItem(SYNC_CLIENT_ID_KEY);
        if (!cid) {
          cid = generateClientId();
          await AsyncStorage.setItem(SYNC_CLIENT_ID_KEY, cid);
        }
        const rawCfg = await AsyncStorage.getItem(SYNC_CONFIG_STORAGE_KEY);
        if (!active) return;
        setClientId(cid);
        if (rawCfg) {
          const parsed = JSON.parse(rawCfg) as Partial<LanSyncConfig>;
          if (parsed && typeof parsed.host === 'string' && typeof parsed.token === 'string') {
            setConfig({
              host: parsed.host,
              fallbackHosts: Array.isArray(parsed.fallbackHosts) ? parsed.fallbackHosts : [],
              port: Number(parsed.port) || DEFAULT_LAN_SYNC_PORT,
              token: parsed.token,
              deviceId: parsed.deviceId || 'zpro-desktop',
              deviceName: parsed.deviceName || 'ZPro Desktop',
              autoSync: parsed.autoSync !== false,
              lastSyncAt: parsed.lastSyncAt ?? null,
              lastSyncedHash: parsed.lastSyncedHash ?? null,
              lastRemoteRevision: parsed.lastRemoteRevision ?? null,
            });
          }
        }
      } catch {
        // ignore corrupted storage
      } finally {
        if (active) setIsHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  const completePairing = useCallback(
    async (payload: LanPairingPayload): Promise<LanSyncActionResult> => {
      setSyncState('searching');
      setLastError(null);
      try {
        const { host, info } = await probeDesktopHosts(
          payload.hosts,
          payload.port,
          payload.token,
          clientId
        );
        const nextConfig: LanSyncConfig = {
          host,
          fallbackHosts: payload.hosts.filter((h) => h !== host),
          port: payload.port,
          token: payload.token,
          deviceId: info.deviceId || payload.deviceId,
          deviceName: info.deviceName || payload.deviceName,
          autoSync: true,
          lastSyncAt: null,
          lastSyncedHash: null,
          lastRemoteRevision: info.revision ?? null,
        };
        await persistConfig(nextConfig);
        setSyncState('connected');
        return {
          ok: true,
          status: 'synced',
          message: `Paired with ${nextConfig.deviceName} (${host}:${nextConfig.port})`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach ZPro Desktop.';
        setSyncState('offline');
        setLastError(msg);
        return { ok: false, status: 'error', message: msg };
      }
    },
    [clientId, persistConfig]
  );

  const pairFromQrString = useCallback(
    async (rawQr: string): Promise<LanSyncActionResult> => {
      const parsed = parsePairingQrPayload(rawQr);
      if (!parsed) {
        const msg = 'QR code is not a valid ZPro Desktop pairing code.';
        setLastError(msg);
        return { ok: false, status: 'error', message: msg };
      }
      return completePairing(parsed);
    },
    [completePairing]
  );

  const pairManually = useCallback(
    async (params: {
      host: string;
      port: number;
      token: string;
    }): Promise<LanSyncActionResult> => {
      const cleanHost = sanitizeHostInput(params.host);
      const cleanToken = params.token.trim();
      const port = Number(params.port) || DEFAULT_LAN_SYNC_PORT;

      if (!cleanHost) {
        const msg = 'Enter your Desktop Wi-Fi IP address (e.g. 192.168.1.12).';
        setLastError(msg);
        return { ok: false, status: 'error', message: msg };
      }
      if (!cleanToken) {
        const msg = 'Enter the Pairing Code shown on ZPro Desktop.';
        setLastError(msg);
        return { ok: false, status: 'error', message: msg };
      }

      return completePairing({
        protocolVersion: 1,
        hosts: [cleanHost],
        port,
        token: cleanToken,
        deviceName: 'ZPro Desktop',
        deviceId: 'zpro-desktop',
      });
    },
    [completePairing]
  );

  const testConnection = useCallback(async (): Promise<LanSyncActionResult> => {
    if (!config) {
      return { ok: false, status: 'error', message: 'Not paired with ZPro Desktop.' };
    }
    setSyncState('searching');
    setLastError(null);
    try {
      const { host, info } = await probeDesktopHosts(
        [config.host, ...config.fallbackHosts],
        config.port,
        config.token,
        clientId
      );
      if (host !== config.host || info.deviceName !== config.deviceName) {
        await persistConfig({
          ...config,
          host,
          deviceName: info.deviceName || config.deviceName,
          deviceId: info.deviceId || config.deviceId,
          lastRemoteRevision: info.revision ?? config.lastRemoteRevision,
        });
      }
      setSyncState('connected');
      return {
        ok: true,
        status: 'synced',
        message: `Connected to ${info.deviceName} (${host}:${config.port}) · Rev #${info.revision}`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Desktop is unreachable on local Wi-Fi.';
      setSyncState('offline');
      setLastError(msg);
      return { ok: false, status: 'error', message: msg };
    }
  }, [config, clientId, persistConfig]);

  const pullFromDesktop = useCallback(async (): Promise<LanSyncActionResult> => {
    if (!config) {
      return { ok: false, status: 'error', message: 'Not paired with ZPro Desktop.' };
    }
    if (isSyncingRef.current) {
      return { ok: false, status: 'error', message: 'Sync already in progress.' };
    }
    isSyncingRef.current = true;
    setSyncState('syncing');
    setLastError(null);
    try {
      const bundle = await pullDesktopState(config, clientId);
      if (!bundle.state) {
        setSyncState('connected');
        return {
          ok: false,
          status: 'error',
          message: 'Desktop has no saved workspace yet. Push from Mobile first.',
        };
      }
      markRemoteApplyCooldown();
      const appliedState = await applyRemoteSyncBundle(bundle.state, bundle.mobileTracker);
      const syncedHash = computeWorkspaceContentHash(appliedState);
      const nowIso = new Date().toISOString();
      await persistConfig({
        ...config,
        deviceName: bundle.meta.deviceName || config.deviceName,
        lastSyncAt: nowIso,
        lastSyncedHash: syncedHash,
        lastRemoteRevision: bundle.meta.revision,
      });
      setPendingConflict(null);
      setSyncState('connected');
      return {
        ok: true,
        status: 'pulled',
        message: `Pulled workspace from ${bundle.meta.deviceName} (Rev #${bundle.meta.revision}).`,
      };
    } catch (err) {
      suppressAutoSyncUntilRef.current = 0;
      const msg = err instanceof Error ? err.message : 'Pull from Desktop failed.';
      setSyncState('offline');
      setLastError(msg);
      return { ok: false, status: 'error', message: msg };
    } finally {
      isSyncingRef.current = false;
    }
  }, [config, clientId, applyRemoteSyncBundle, persistConfig, markRemoteApplyCooldown]);

  const pushToDesktop = useCallback(
    async (force = false): Promise<LanSyncActionResult> => {
      if (!config) {
        return { ok: false, status: 'error', message: 'Not paired with ZPro Desktop.' };
      }
      if (isSyncingRef.current) {
        return { ok: false, status: 'error', message: 'Sync already in progress.' };
      }
      isSyncingRef.current = true;
      setSyncState('syncing');
      setLastError(null);
      try {
        const trackerSnap = getMobileTrackerSnapshot();
        const localHash = computeWorkspaceContentHash(state);
        const res = await pushMobileState({
          config,
          clientId,
          state,
          mobileTracker: trackerSnap,
          baseHash: config.lastSyncedHash,
          force,
        });

        if (res.conflict && res.desktopState && res.desktopMeta) {
          const conflictObj: LanSyncConflict = {
            detectedAt: new Date().toISOString(),
            localUpdatedAt: lastLocalChangeAt,
            localHash,
            localSummary: summarizeLocalWorkspace(state, trackerSnap),
            desktopUpdatedAt: res.desktopMeta.updatedAt,
            desktopHash: res.desktopMeta.contentHash,
            desktopDeviceName: res.desktopMeta.deviceName || config.deviceName,
            desktopSummary: res.desktopMeta.summary,
            desktopState: res.desktopState,
            desktopMobileTracker: res.desktopMobileTracker ?? null,
          };
          setPendingConflict(conflictObj);
          setSyncState('connected');
          return {
            ok: false,
            status: 'conflict',
            message: 'Both Desktop and Mobile have unsynced changes. Choose which version to keep.',
            conflict: conflictObj,
          };
        }

        const nowIso = new Date().toISOString();
        await persistConfig({
          ...config,
          lastSyncAt: nowIso,
          lastSyncedHash: res.meta?.contentHash || localHash,
          lastRemoteRevision: res.meta?.revision ?? config.lastRemoteRevision,
        });
        setPendingConflict(null);
        setSyncState('connected');
        return {
          ok: true,
          status: 'pushed',
          message: `Pushed workspace to ${config.deviceName}${res.meta ? ` (Rev #${res.meta.revision})` : ''}.`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Push to Desktop failed.';
        setSyncState('offline');
        setLastError(msg);
        return { ok: false, status: 'error', message: msg };
      } finally {
        isSyncingRef.current = false;
      }
    },
    [config, clientId, state, lastLocalChangeAt, getMobileTrackerSnapshot, persistConfig]
  );

  /**
   * Smart 3-way hash comparison sync:
   * - Equal hashes -> already in sync (no-op)
   * - Only Desktop changed since lastSyncedHash -> auto pull
   * - Only Mobile changed since lastSyncedHash -> auto push
   * - Both changed (or first sync with differing states) -> explicit user conflict prompt (never silently wipes data!)
   */
  const syncNow = useCallback(async (): Promise<LanSyncActionResult> => {
    if (!config) {
      return { ok: false, status: 'error', message: 'Not paired with ZPro Desktop.' };
    }
    if (isSyncingRef.current) {
      return { ok: false, status: 'error', message: 'Sync already in progress.' };
    }
    isSyncingRef.current = true;
    setSyncState('syncing');
    setLastError(null);

    try {
      const { host, info } = await probeDesktopHosts(
        [config.host, ...config.fallbackHosts],
        config.port,
        config.token,
        clientId
      );
      const activeConfig: LanSyncConfig =
        host === config.host ? config : { ...config, host };

      const trackerSnap = getMobileTrackerSnapshot();
      const localHash = computeWorkspaceContentHash(state);
      const remoteHash = info.contentHash || '';
      const baseHash = activeConfig.lastSyncedHash;

      // Case 1: Desktop has no state yet -> push Mobile
      if (!info.hasState || !remoteHash) {
        const res = await pushMobileState({
          config: activeConfig,
          clientId,
          state,
          mobileTracker: trackerSnap,
          baseHash: null,
          force: true,
        });
        const nowIso = new Date().toISOString();
        await persistConfig({
          ...activeConfig,
          deviceName: info.deviceName || activeConfig.deviceName,
          lastSyncAt: nowIso,
          lastSyncedHash: res.meta?.contentHash || localHash,
          lastRemoteRevision: res.meta?.revision ?? info.revision,
        });
        setPendingConflict(null);
        setSyncState('connected');
        return {
          ok: true,
          status: 'pushed',
          message: `Initialized ${info.deviceName} with Mobile workspace.`,
        };
      }

      // Case 2: Already identical -> just refresh sync timestamp
      if (localHash === remoteHash) {
        const nowIso = new Date().toISOString();
        await persistConfig({
          ...activeConfig,
          deviceName: info.deviceName || activeConfig.deviceName,
          lastSyncAt: nowIso,
          lastSyncedHash: localHash,
          lastRemoteRevision: info.revision,
        });
        setPendingConflict(null);
        setSyncState('connected');
        return {
          ok: true,
          status: 'noop',
          message: `Already up to date with ${info.deviceName}.`,
        };
      }

      // Case 3: Only Desktop changed -> fast-forward Pull
      if (baseHash && localHash === baseHash && remoteHash !== baseHash) {
        const bundle = await pullDesktopState(activeConfig, clientId);
        if (bundle.state) {
          markRemoteApplyCooldown();
          const appliedState = await applyRemoteSyncBundle(bundle.state, bundle.mobileTracker);
          const nowIso = new Date().toISOString();
          await persistConfig({
            ...activeConfig,
            deviceName: bundle.meta.deviceName || activeConfig.deviceName,
            lastSyncAt: nowIso,
            lastSyncedHash: computeWorkspaceContentHash(appliedState),
            lastRemoteRevision: bundle.meta.revision,
          });
          setPendingConflict(null);
          setSyncState('connected');
          return {
            ok: true,
            status: 'pulled',
            message: `Pulled latest changes from ${bundle.meta.deviceName}.`,
          };
        }
      }

      // Case 4: Only Mobile changed -> fast-forward Push
      if (baseHash && remoteHash === baseHash && localHash !== baseHash) {
        const res = await pushMobileState({
          config: activeConfig,
          clientId,
          state,
          mobileTracker: trackerSnap,
          baseHash,
          force: false,
        });
        if (!res.conflict) {
          const nowIso = new Date().toISOString();
          await persistConfig({
            ...activeConfig,
            deviceName: info.deviceName || activeConfig.deviceName,
            lastSyncAt: nowIso,
            lastSyncedHash: res.meta?.contentHash || localHash,
            lastRemoteRevision: res.meta?.revision ?? info.revision,
          });
          setPendingConflict(null);
          setSyncState('connected');
          return {
            ok: true,
            status: 'pushed',
            message: `Pushed latest Mobile changes to ${info.deviceName}.`,
          };
        }
      }

      // Case 5: Both diverged OR initial sync with differing workspaces -> explicit Conflict Prompt
      const bundle = await pullDesktopState(activeConfig, clientId);
      if (bundle.state) {
        const conflictObj: LanSyncConflict = {
          detectedAt: new Date().toISOString(),
          localUpdatedAt: lastLocalChangeAt,
          localHash,
          localSummary: summarizeLocalWorkspace(state, trackerSnap),
          desktopUpdatedAt: bundle.meta.updatedAt,
          desktopHash: bundle.meta.contentHash,
          desktopDeviceName: bundle.meta.deviceName || activeConfig.deviceName,
          desktopSummary: bundle.meta.summary,
          desktopState: bundle.state,
          desktopMobileTracker: bundle.mobileTracker,
        };
        setPendingConflict(conflictObj);
        setSyncState('connected');
        return {
          ok: false,
          status: 'conflict',
          message: 'Desktop and Mobile workspaces differ. Choose which copy to keep.',
          conflict: conflictObj,
        };
      }

      setSyncState('connected');
      return { ok: false, status: 'error', message: 'Unable to compare remote Desktop state.' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LAN Sync failed. Check Wi-Fi connection.';
      setSyncState('offline');
      setLastError(msg);
      return { ok: false, status: 'error', message: msg };
    } finally {
      isSyncingRef.current = false;
    }
  }, [
    config,
    clientId,
    state,
    lastLocalChangeAt,
    getMobileTrackerSnapshot,
    applyRemoteSyncBundle,
    persistConfig,
    markRemoteApplyCooldown,
  ]);

  const resolveConflict = useCallback(
    async (choice: 'desktop' | 'mobile' | 'cancel'): Promise<LanSyncActionResult> => {
      if (choice === 'cancel') {
        setPendingConflict(null);
        return { ok: true, status: 'noop', message: 'Sync conflict cancelled. No data overwritten.' };
      }
      if (!config || !pendingConflict) {
        return { ok: false, status: 'error', message: 'No active conflict to resolve.' };
      }
      if (choice === 'desktop') {
        markRemoteApplyCooldown();
        const appliedState = await applyRemoteSyncBundle(
          pendingConflict.desktopState,
          pendingConflict.desktopMobileTracker
        );
        const nowIso = new Date().toISOString();
        await persistConfig({
          ...config,
          lastSyncAt: nowIso,
          lastSyncedHash: computeWorkspaceContentHash(appliedState),
        });
        setPendingConflict(null);
        setSyncState('connected');
        return {
          ok: true,
          status: 'pulled',
          message: `Applied Desktop workspace (${pendingConflict.desktopDeviceName}).`,
        };
      }
      // choice === 'mobile' -> force push Mobile to Desktop (Desktop auto-backs up previous zpro-data.json)
      return pushToDesktop(true);
    },
    [config, pendingConflict, applyRemoteSyncBundle, persistConfig, pushToDesktop, markRemoteApplyCooldown]
  );

  const setAutoSync = useCallback(
    async (enabled: boolean) => {
      if (!config) return;
      await persistConfig({ ...config, autoSync: enabled });
    },
    [config, persistConfig]
  );

  const unpair = useCallback(async () => {
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    setPendingConflict(null);
    setLastError(null);
    setSyncState('offline');
    await persistConfig(null);
  }, [persistConfig]);

  // Initial background reachability / auto-sync on boot when paired
  useEffect(() => {
    if (!isHydrated || !isLoaded || !config) return;
    if (config.autoSync) {
      syncNow().catch(() => {});
    } else {
      testConnection().catch(() => {});
    }
    // Only trigger on initial hydration/pairing readiness
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, isLoaded, config?.host, config?.port, config?.token]);

  // Debounced auto-sync when local workspace changes (with bounded cooldown echo suppression)
  useEffect(() => {
    if (!isHydrated || !isLoaded || !config || !config.autoSync || pendingConflict) return;
    if (Date.now() < suppressAutoSyncUntilRef.current) {
      return;
    }
    if (!config.lastSyncedHash) return; // Require initial sync handshake before background pushing

    cancelPendingAutoSync();
    autoSyncTimerRef.current = setTimeout(() => {
      if (Date.now() < suppressAutoSyncUntilRef.current) return;
      const localHash = computeWorkspaceContentHash(state);
      if (localHash !== config.lastSyncedHash && !isSyncingRef.current) {
        syncNow().catch(() => {});
      }
    }, 1800);

    return () => {
      cancelPendingAutoSync();
    };
  }, [state, isHydrated, isLoaded, config, pendingConflict, syncNow, cancelPendingAutoSync]);

  // Auto-sync on app foreground resume
  useEffect(() => {
    if (!config || !config.autoSync) return;
    const sub = RNAppState.addEventListener('change', (next) => {
      if (next === 'active' && !isSyncingRef.current && !pendingConflict) {
        syncNow().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [config, pendingConflict, syncNow]);

  const value = useMemo<SyncContextValue>(
    () => ({
      config,
      isPaired: Boolean(config),
      syncState,
      lastError,
      pendingConflict,
      isHydrated,
      pairFromQrString,
      pairManually,
      testConnection,
      syncNow,
      pullFromDesktop,
      pushToDesktop,
      resolveConflict,
      setAutoSync,
      unpair,
      clearError,
    }),
    [
      config,
      syncState,
      lastError,
      pendingConflict,
      isHydrated,
      pairFromQrString,
      pairManually,
      testConnection,
      syncNow,
      pullFromDesktop,
      pushToDesktop,
      resolveConflict,
      setAutoSync,
      unpair,
      clearError,
    ]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
};

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSync must be used inside SyncProvider');
  }
  return ctx;
}
