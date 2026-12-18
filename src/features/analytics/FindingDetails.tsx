import { Disclosure, Text } from '@/design-system';
import { formatNumber, t } from '@/i18n';

import { formatQValue } from './format';

export function FindingDetails({ row }: { row: { n: number; rho: number; q: number } }) {
  return (
    <Disclosure title={t('insights.details', { n: row.n })}>
      <Text variant="metricSm" tone="secondary">
        {t('insights.evidence', { n: row.n, rho: formatNumber(row.rho, 2), q: formatQValue(row.q) })}
      </Text>
    </Disclosure>
  );
}
