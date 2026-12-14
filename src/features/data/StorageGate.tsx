import { useEffect, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { ErrorState, LoadingState, Screen } from '@/design-system';
import { t } from '@/i18n';
import { getDb } from '@/services/database/db';

/** Do not accept private input or start a timed run until protected storage is ready. */
export function StorageGate({ children, onFailure }: PropsWithChildren<{ onFailure?: () => void }>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'checking' | 'ready' | 'error'>('checking');
  const preview = Platform.OS === 'web';
  useEffect(() => {
    if (preview) return;
    let active = true;
    void getDb().then(
      () => { if (active) setState('ready'); },
      () => {
        if (active) {
          onFailure?.();
          setState('error');
        }
      },
    );
    return () => { active = false; };
  }, [attempt, preview, onFailure]);

  if (preview) return __DEV__ ? children : <Screen><ErrorState body={t('common.webPreview')} /></Screen>;
  if (state === 'ready') return children;
  if (state === 'checking') return <Screen><LoadingState /></Screen>;
  return (
    <Screen>
      <ErrorState
        body={t('common.storageError')}
        onRetry={() => {
          setState('checking');
          setAttempt((n) => n + 1);
        }}
      />
    </Screen>
  );
}
