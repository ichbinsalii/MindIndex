import { fireEvent, render, screen } from '@testing-library/react-native';

import { Stepper, nextStepperValue } from '@/design-system/primitives/Stepper';
import { ThemeProvider } from '@/design-system/themes/ThemeProvider';

jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: Record<string, unknown>) => unknown) => select({ demoMode: false }),
}));

const b = { step: 0.5, min: 0, max: 2, initial: 1 };

describe('nextStepperValue (shared by buttons and screen-reader actions)', () => {
  it('starts an empty field at initial on +, and leaves it empty on -', () => {
    expect(nextStepperValue(null, 1, b)).toBe(1);
    expect(nextStepperValue(null, -1, b)).toBeNull();
  });
  it('clamps initial into bounds', () => {
    expect(nextStepperValue(null, 1, { ...b, initial: 9 })).toBe(2);
  });
  it('steps, rounds and clamps', () => {
    expect(nextStepperValue(1, 1, b)).toBe(1.5);
    expect(nextStepperValue(2, 1, b)).toBe(2);
    expect(nextStepperValue(0, -1, b)).toBe(0);
    expect(nextStepperValue(0.1, 1, { ...b, step: 0.2 })).toBe(0.3);
  });
});

describe('Stepper accessibility', () => {
  const setup = async (value: number | null) => {
    const onChange = jest.fn();
    await render(
      <ThemeProvider>
        <Stepper
          label="Sleep"
          value={value}
          onChange={onChange}
          {...b}
          format={(v) => `${v} h`}
          emptyLabel="Not recorded"
        />
      </ThemeProvider>,
    );
    return { onChange, control: screen.getByRole('adjustable') };
  };
  const act = (control: ReturnType<typeof screen.getByRole>, actionName: string) =>
    fireEvent(control, 'accessibilityAction', { nativeEvent: { actionName } });

  it('exposes one adjustable control with the spoken value', async () => {
    const { control } = await setup(null);
    expect(control.props.accessibilityLabel).toBe('Sleep');
    expect(control.props.accessibilityValue).toEqual({ text: 'Not recorded' });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('offers only actions that change the value, matching the buttons', async () => {
    const { control, onChange } = await setup(null);
    expect(control.props.accessibilityActions).toEqual([{ name: 'increment' }]);
    await act(control, 'decrement');
    expect(onChange).not.toHaveBeenCalled();
    await act(control, 'increment');
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('stops at max', async () => {
    const { control, onChange } = await setup(2);
    expect(control.props.accessibilityActions).toEqual([{ name: 'decrement' }]);
    await act(control, 'increment');
    expect(onChange).not.toHaveBeenCalled();
  });
});
