import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Prompt } from '../src/ui/diceRoll/Prompt';

describe('Prompt', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('renders the roll instruction', () => {
    render(<Prompt partial={[{ seat: 0, value: null }]} />);
    expect(screen.getByText('Tap to roll the die')).toBeOnTheScreen();
  });

  it('calls onRoll once after the spin finishes, ignoring repeat taps', () => {
    const onRoll = jest.fn();
    render(<Prompt partial={[{ seat: 0, value: null }]} onRoll={onRoll} />);

    const die = screen.getByText('🎲');
    fireEvent.press(die);
    fireEvent.press(die); // ignored while spinning
    expect(onRoll).not.toHaveBeenCalled();

    act(() => jest.runAllTimers());
    expect(onRoll).toHaveBeenCalledTimes(1);
  });
});
