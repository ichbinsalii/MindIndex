import { setLanguage, t, tPlural } from '@/i18n';

describe('tPlural', () => {
  afterEach(() => setLanguage('en'));

  it('picks the English singular and plural forms', () => {
    setLanguage('en');
    expect(tPlural('trends.sessionsInRange', 1)).toBe('1 session in this period');
    expect(tPlural('trends.sessionsInRange', 27)).toBe('27 sessions in this period');
    expect(tPlural('trends.sessionsInRange', 0)).toBe('0 sessions in this period');
  });

  it('interpolates extra params alongside {n}', () => {
    setLanguage('en');
    expect(tPlural('spoken.taskChart', 1, { label: 'Attention' })).toBe('Attention, 1 session');
    expect(tPlural('spoken.calibrationTally', 3, { b: 8 })).toBe('Baseline: 3 of 8 days');
  });

  it('uses the Turkish form (no plural suffix after a number)', () => {
    setLanguage('tr');
    expect(tPlural('trends.sessionsInRange', 1)).toBe('Bu dönemde 1 oturum');
    expect(tPlural('trends.sessionsInRange', 5)).toBe('Bu dönemde 5 oturum');
  });

  it('leaves plain keys working', () => {
    setLanguage('en');
    expect(t('spoken.noValue')).toBe('no result today');
  });
});
