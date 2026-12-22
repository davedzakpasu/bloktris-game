import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Prompt } from '../src/ui/diceRoll/Prompt';

describe('Prompt', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('renders the roll instruction', () => {
    render(<Prompt partial={[{ seat: 0, rolls: [] }]} />);
    expect(screen.getByText('Tap to roll the die')).toBeOnTheScreen();
  });

  it('names the roller in hot-seat and labels the chips', () => {
    render(
      <Prompt
        rollerLabel="Player 2"
        partial={[
          { seat: 1, label: 'You', rolls: [4] },
          { seat: 2, label: 'Bot', rolls: [] },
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
        partial={[{ seat: 0, rolls: [] }]}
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

  it('says who you tied with and asks for another roll', () => {
    render(
      <Prompt
        partial={[
          { seat: 1, label: 'You', rolls: [5], tied: true },
          { seat: 2, label: 'Bot', rolls: [5, 3] },
        ]}
        tie={{ value: 5, withWhom: 'a bot' }}
      />,
    );
    expect(screen.getByText('You tied! Tap to roll again')).toBeOnTheScreen();
    expect(screen.getByText(/^Tied on 5 with a bot\./)).toBeOnTheScreen();
    expect(screen.getByText('5 › 3')).toBeOnTheScreen();
  });
});
