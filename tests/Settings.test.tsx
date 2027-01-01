import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { HomeScreen } from '../src/ui/home/HomeScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

// The real sound and vibration code, on fake native modules.
jest.unmock('../src/sfx');
jest.unmock('../src/haptics');
jest.mock('expo-audio', () => ({ createAudioPlayer: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Error: 'error' },
}));

const KEY = 'bloktris.settings.v1';
const play = jest.fn();
const flush = () => new Promise((r) => setTimeout(r, 0));

/** Fresh copies of the modules, as after an app restart. */
function restart() {
  let mods!: typeof import('../src/settings') &
    typeof import('../src/sfx') &
    typeof import('../src/haptics');
  jest.isolateModules(() => {
    mods = {
      ...jest.requireActual('../src/settings'),
      ...jest.requireActual('../src/sfx'),
      ...jest.requireActual('../src/haptics'),
    };
  });
  return mods;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  jest
    .mocked(createAudioPlayer)
    .mockReturnValue({ seekTo: async () => {}, play } as never);
});

describe('settings', () => {
  it('silences sound and vibration separately, starting with both on', async () => {
    const app = restart();
    app.playPlace();
    app.hapticPlace();
    await flush();
    expect(play).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    app.setSetting('sound', false);
    app.playPlace();
    app.playDie(1);
    app.hapticPlace();
    await flush();
    expect(play).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);

    app.setSetting('vibration', false);
    app.hapticPlace();
    app.hapticDie();
    app.hapticInvalid();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('remembers the choice after a restart', async () => {
    restart().setSetting('sound', false);
    await flush();
    const app = restart();
    await app.loadSettings();
    expect(app.getSettings()).toEqual({
      sound: false,
      vibration: true,
      botLevel: 'normal',
      playerNames: ['', '', '', ''],
      onlineName: '',
      language: null,
    });
  });

  it('remembers how well the bots play', async () => {
    restart().setSetting('botLevel', 'hard');
    await flush();
    const app = restart();
    await app.loadSettings();
    expect(app.getSettings().botLevel).toBe('hard');
  });

  it('keeps everything on when the save is unreadable', async () => {
    jest.spyOn(console, 'debug').mockImplementation(() => {});
    for (const bad of ['{nope', '7', '{"sound":"x","botLevel":"x"}']) {
      await AsyncStorage.setItem(KEY, bad);
      const app = restart();
      await app.loadSettings();
      expect(app.getSettings()).toEqual({
        sound: true,
        vibration: true,
        botLevel: 'normal',
        playerNames: ['', '', '', ''],
        onlineName: '',
        language: null,
      });
    }
  });

  it('lets a switch flipped during loading win', async () => {
    await AsyncStorage.setItem(KEY, '{"sound":true,"vibration":true}');
    const app = restart();
    const loading = app.loadSettings();
    app.setSetting('sound', false);
    await loading;
    expect(app.getSettings().sound).toBe(false);
  });
});

describe('Settings dialog', () => {
  it('opens from the menu and flips the switches', async () => {
    render(
      <HomeScreen
        canResume={false}
        onResume={jest.fn()}
        onNewGame={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByLabelText('Settings'));
    const sound = screen.getByLabelText('Sound');
    expect(sound.props.value).toBe(true);
    expect(screen.getByLabelText('Vibration').props.value).toBe(true);

    fireEvent(sound, 'valueChange', false);
    expect(screen.getByLabelText('Sound').props.value).toBe(false);
    await flush();
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toEqual({
      sound: false,
      vibration: true,
      botLevel: 'normal',
      playerNames: ['', '', '', ''],
      onlineName: '',
      language: null,
    });

    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByLabelText('Sound')).toBeNull();
  });

  it('changes the language at once, and remembers it', async () => {
    render(
      <HomeScreen
        canResume={false}
        onResume={jest.fn()}
        onNewGame={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByLabelText('Settings'));
    expect(screen.getByLabelText('English')).toBeChecked();
    fireEvent.press(screen.getByLabelText('Français'));
    expect(screen.getByLabelText('Français')).toBeChecked();
    expect(screen.getByLabelText('Son')).toBeOnTheScreen();
    await flush();
    const app = restart();
    await app.loadSettings();
    expect(app.getSettings().language).toBe('fr');

    fireEvent.press(screen.getByLabelText('English'));
    expect(screen.getByLabelText('Sound')).toBeOnTheScreen();
  });
});
