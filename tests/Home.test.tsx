import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { getSettings, setSetting } from '../src/settings';
import { HomeScreen } from '../src/ui/home/HomeScreen';
import { HELP_SEEN_KEY } from '../src/ui/hud/useFirstRunHelp';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const onNewGame = jest.fn();
const onResume = jest.fn();
const renderHome = (props = {}) =>
  render(
    <HomeScreen
      canResume={false}
      onResume={onResume}
      onNewGame={onNewGame}
      {...props}
    />,
  );
const reduceMotion = (on: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(on);

beforeEach(() => {
  jest.clearAllMocks();
  reduceMotion(false);
  setSetting('botLevel', 'normal');
});

describe('Home menu', () => {
  it('opens How to play, which then won’t open by itself in a match', async () => {
    await AsyncStorage.clear();
    renderHome();
    fireEvent.press(screen.getByText('How to play'));
    expect(screen.getByText('1. Start in your corner')).toBeOnTheScreen();

    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('1. Start in your corner')).toBeNull();
    expect(await AsyncStorage.getItem(HELP_SEEN_KEY)).toBe('1');
  });

  it('offers a saved match first, and never two starts from one', async () => {
    renderHome({
      canResume: true,
      resumeSummary: 'Your turn (Blue), 14 pieces left',
    });
    expect(
      screen.getByText('Your turn (Blue), 14 pieces left'),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Resume match'));
    fireEvent.press(screen.getByText('Resume match'));
    await waitFor(() => expect(onResume).toHaveBeenCalled());
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('marks a saved match against hard bots', () => {
    renderHome({ canResume: true, resumeLevel: 'hard' });
    expect(screen.getByText('Hard bots')).toBeOnTheScreen();
  });

  it('says nothing about bots for a match without any', () => {
    renderHome({ canResume: true });
    expect(screen.queryByText(/ bots$/)).toHaveTextContent('Play vs 3 bots');
  });

  it('offers three levels and keeps the choice', () => {
    renderHome();
    const on = (name: string) =>
      screen.getByLabelText(name).props.accessibilityState.checked;
    expect(on('Normal bots')).toBe(true);
    fireEvent.press(screen.getByLabelText('Hard bots'));
    expect(on('Hard bots')).toBe(true);
    expect(on('Normal bots')).toBe(false);
    expect(getSettings().botLevel).toBe('hard');
  });

  it('starts at once under reduced motion', async () => {
    reduceMotion(true);
    renderHome();
    await act(async () => {});
    fireEvent.press(screen.getByText('4 players on one device'));
    fireEvent.press(screen.getByText('Go to the dice'));
    expect(onNewGame).toHaveBeenCalledWith(4, ['', '', '', '']);
    // Nothing moves, so there is nothing to pause.
    expect(screen.queryByLabelText('Pause the board')).toBeNull();
  });

  it('asks who plays, and remembers them', async () => {
    reduceMotion(true);
    renderHome({ canResume: true });
    await act(async () => {});
    fireEvent.press(screen.getByText('4 players on one device'));
    expect(screen.getByText(/replaces your saved match/)).toBeOnTheScreen();
    fireEvent.changeText(screen.getByLabelText('Name of player 2'), ' Ama ');
    // Closing starts nothing and forgets nothing.
    fireEvent.press(screen.getByLabelText('Close'));
    expect(onNewGame).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('4 players on one device'));
    fireEvent.press(screen.getByText('Go to the dice'));
    expect(onNewGame).toHaveBeenCalledWith(4, ['', 'Ama', '', '']);
    expect(getSettings().playerNames).toEqual(['', 'Ama', '', '']);
    fireEvent.press(screen.getByText('4 players on one device'));
    expect(screen.getByDisplayValue('Ama')).toBeOnTheScreen();
    setSetting('playerNames', ['', '', '', '']);
  });

  it('can pause the board that plays by itself', async () => {
    renderHome();
    fireEvent.press(await screen.findByLabelText('Pause the board'));
    expect(screen.getByLabelText('Play the board')).toBeOnTheScreen();
  });
});
