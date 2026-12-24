import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform, Share } from 'react-native';
import { SITE_URL } from '../src/appInfo';
import { shareGame } from '../src/share';
import { HomeScreen } from '../src/ui/home/HomeScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

afterEach(() => jest.restoreAllMocks());

describe('sharing on a phone', () => {
  it('opens the share sheet from the home menu, one at a time', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({
      action: Share.sharedAction,
      activityType: undefined,
    });
    render(
      <HomeScreen
        canResume={false}
        onResume={jest.fn()}
        onNewGame={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByLabelText('Share Bloktris'));
    fireEvent.press(screen.getByLabelText('Share Bloktris'));
    await act(async () => {});
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].message).toContain(SITE_URL);
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('says so when it can’t', async () => {
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('no'));
    render(
      <HomeScreen
        canResume={false}
        onResume={jest.fn()}
        onNewGame={jest.fn()}
      />,
    );
    fireEvent.press(screen.getByLabelText('Share Bloktris'));
    expect(await screen.findByText("Can't share")).toBeOnTheScreen();
  });
});

describe('sharing in a browser', () => {
  const real = globalThis.navigator;
  const browser = (navigator: object) =>
    Object.defineProperty(globalThis, 'navigator', {
      value: navigator,
      configurable: true,
      writable: true,
    });
  const named = (name: string) => Object.assign(new Error(name), { name });
  const writeText = jest.fn();
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
    writeText.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => browser(real));

  it('uses the share sheet when there is one', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    browser({ share, clipboard: { writeText } });
    expect(await shareGame('Hello')).toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: 'Bloktris',
      text: 'Hello',
      url: SITE_URL,
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies nothing when the player closes the sheet', async () => {
    const share = jest.fn().mockRejectedValue(named('AbortError'));
    browser({ share, clipboard: { writeText } });
    expect(await shareGame('Hello')).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the message and the address without a working sheet', async () => {
    browser({ clipboard: { writeText } });
    expect(await shareGame('Hello')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`Hello\n${SITE_URL}`);

    const share = jest.fn().mockRejectedValue(named('NotAllowedError'));
    browser({ share, clipboard: { writeText } });
    expect(await shareGame('Hello')).toBe('copied');
  });

  it('fails quietly when nothing works', async () => {
    browser({});
    expect(await shareGame('Hello')).toBe('failed');
  });
});
