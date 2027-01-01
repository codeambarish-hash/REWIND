import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collect2026Activity,
  disconnectGitHub,
  fetchAuthStatus,
  fetchSavedActivityReport,
  isTrustedOAuthOrigin,
  requestGitHubAuthUrl,
  type AuthStatusResponse,
  type GitHubActivityReport,
} from '../services/githubService';

export interface GitHubRewindState {
  status: AuthStatusResponse | null;
  report: GitHubActivityReport | null;
  loadingStatus: boolean;
  connecting: boolean;
  collecting: boolean;
  disconnecting: boolean;
  error: string | null;
  refreshStatus: () => Promise<void>;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => Promise<void>;
  handleCollect: () => Promise<void>;
}

/**
 * Shared client state for GitHub OAuth and validated 2026 activity data.
 * Keeps a single source of truth across the 3D cube layers, Rewind Story, and verification panel.
 */
export function useGitHubRewind(enabled = true): GitHubRewindState {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [report, setReport] = useState<GitHubActivityReport | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(enabled);
  const [connecting, setConnecting] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const next = await fetchAuthStatus();
      setStatus(next);
      if (next.connected) {
        const saved = await fetchSavedActivityReport().catch(() => null);
        setReport(saved);
      } else {
        setReport(null);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach server.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshStatus();
  }, [enabled, refreshStatus]);

  useEffect(() => {
    if (!enabled) return;
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        void refreshStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(
          typeof event.data?.error === 'string'
            ? event.data.error
            : 'GitHub authorization was canceled or failed.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [enabled, refreshStatus, stopPolling]);

  const handleConnect = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      const data = await requestGitHubAuthUrl();
      if (!data.url) {
        throw new Error('Authorization URL was not returned.');
      }

      const popup = window.open(data.url, 'github_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Please allow popups for this site to authorize GitHub.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const next = await fetchAuthStatus();
          setStatus(next);
          if (next.connected) {
            const saved = await fetchSavedActivityReport().catch(() => null);
            setReport(saved);
          }
        } catch {
          // Ignore transient status refresh errors when user manually closes popup
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Unable to start GitHub OAuth.');
    }
  }, [stopPolling]);

  const handleDisconnect = useCallback(async () => {
    setError(null);
    setDisconnecting(true);
    try {
      await disconnectGitHub();
      setReport(null);
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect GitHub.');
    } finally {
      setDisconnecting(false);
    }
  }, [refreshStatus]);

  const collectingRef = useRef(false);

  const handleCollect = useCallback(async () => {
    if (collectingRef.current) return;
    collectingRef.current = true;
    setError(null);
    setCollecting(true);
    try {
      const nextReport = await collect2026Activity(status?.targetUsername);
      setReport(nextReport);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to collect 2026 activity.';
      if (/expired|revoked|not connected/i.test(message)) {
        await refreshStatus();
      }
      setError(message);
    } finally {
      collectingRef.current = false;
      setCollecting(false);
    }
  }, [refreshStatus, status?.targetUsername]);

  return {
    status,
    report,
    loadingStatus,
    connecting,
    collecting,
    disconnecting,
    error,
    refreshStatus,
    handleConnect,
    handleDisconnect,
    handleCollect,
  };
}
