import { CloseAction } from '@/components/CloseAction';
import { Screen } from '@/design-system';
import { GuideContent } from '@/features/guide/GuideContent';
import { t } from '@/i18n';

export default function GuideIndex() {
  return (
    <Screen title={t('guide.title')} accessory={<CloseAction />}>
      <GuideContent />
    </Screen>
  );
}
