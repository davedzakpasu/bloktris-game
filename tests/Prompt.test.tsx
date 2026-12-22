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

  it('names the roller in hot-seat and labels the chips', () => {
    render(
      <Prompt
        rollerLabel="Player 2"
        partial={[
          { seat: 1, label: 'You', value: 4 },
          { seat: 2, label: 'Bot', value: null },
        ]}
      />,
    );
    expect(screen.getByText('Player 2: tap to roll the die')).toBeOnTheScreen();
    expect(screen.getByText('You')).toBeOnTheScreen();
    expect(screen.getByText('Bot')).toBeOnTheScreen();
  });

  it('lands on the rolled value and calls onRoll once, ignoring repeat taps', () => {
    const onRoll = jest.fn();
    render(
      <Prompt
        partial={[{ seat: 0, value: null }]}
        onRoll={onRoll}
        rollValue={5}
      />,
    );

    const die = screen.getByLabelText('Roll the die');
    fireEvent.press(die);
    fireEvent.press(die); // ignored while rolling
    expect(screen.getByText('Rolling…')).toBeOnTheScreen();
    expect(onRoll).not.toHaveBeenCalled();

    act(() => jest.runAllTimers());
    expect(onRoll).toHaveBeenCalledTimes(1);
    expect(screen.getByText('You rolled a 5')).toBeOnTheScreen();

    // Tapping the landed die doesn't roll again.
    fireEvent.press(die);
    act(() => jest.runAllTimers());
    expect(onRoll).toHaveBeenCalledTimes(1);
  });
});
