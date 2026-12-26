import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import * as pi from '../src/pi/pi';
import { HomeScreen } from '../src/ui/home/HomeScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// As in the Pi build, where Metro takes the `.pi` files (metro.config.js).
jest.mock('../src/edition', () => jest.requireActual('../src/edition.pi'));
jest.mock('../src/ui/home/PiMenu', () =>
  jest.requireActual('../src/ui/home/PiMenu.pi'),
);
jest.mock('../src/pi/pi', () => ({
  signIn: jest.fn(),
  tip: jest.fn(),
  usePiUsername: jest.fn(),
}));
const mocked = jest.mocked(pi);

const renderHome = () =>
  render(
    <HomeScreen canResume={false} onResume={jest.fn()} onNewGame={jest.fn()} />,
  );
const press = (label: string) =>
  act(async () => {
    fireEvent.press(screen.getByText(label));
  });

beforeEach(() => {
  mocked.signIn.mockReset();
  mocked.tip.mockReset();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mocked.usePiUsername.mockReturnValue(null);
});

describe('The Pi build', () => {
  it('has every way to play but four on one device', () => {
    renderHome();
    expect(screen.getByLabelText('Biskorna')).toBeOnTheScreen();
    expect(screen.queryByText(/Bloktris/)).toBeNull();
    expect(screen.getByText('Play vs 3 bots')).toBeOnTheScreen();
    expect(screen.getByText('Play online')).toBeOnTheScreen();
    expect(screen.queryByText('4 players on one device')).toBeNull();
  });

  it('keeps players inside Pi: no links to GitHub', () => {
    renderHome();
    fireEvent.press(screen.getByText('About'));
    expect(screen.getByText('About Biskorna')).toBeOnTheScreen();
    expect(screen.queryByText('Send feedback')).toBeNull();
    expect(screen.queryByText('What’s new')).toBeNull();
  });

  it('opens its privacy policy and terms from About', () => {
    const assign = jest.fn();
    const { location } = globalThis;
    Object.defineProperty(globalThis, 'location', {
      configurable: true,
      value: { assign },
    });
    renderHome();
    fireEvent.press(screen.getByText('About'));
    fireEvent.press(screen.getByText('Privacy policy'));
    fireEvent.press(screen.getByText('Terms of service'));
    expect(assign.mock.calls).toEqual([['/privacy'], ['/terms']]);
    Object.defineProperty(globalThis, 'location', {
      configurable: true,
      value: location,
    });
  });

  it('lets a failed sign-in be tried again', async () => {
    mocked.signIn.mockRejectedValueOnce(new Error('no'));
    renderHome();
    await press('Sign in with Pi');
    await press('Sign-in failed. Try again in the Pi Browser');
    expect(mocked.signIn).toHaveBeenCalledTimes(2);
  });

  it('takes a tip and says thank you', async () => {
    mocked.usePiUsername.mockReturnValue('someone');
    mocked.tip.mockResolvedValue('paid');
    renderHome();
    await press('@someone');
    await press('Support Biskorna with 1 Pi');
    expect(
      screen.getByText('Thank you for supporting Biskorna!'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Support Biskorna with 1 Pi')).toBeNull();
  });

  it('can try again after a payment that didn’t go through', async () => {
    mocked.usePiUsername.mockReturnValue('someone');
    mocked.tip.mockRejectedValue(new Error('no'));
    renderHome();
    await press('@someone');
    await press('Support Biskorna with 1 Pi');
    expect(screen.getByText(/didn’t go through/)).toBeOnTheScreen();
    expect(screen.getByText('Support Biskorna with 1 Pi')).toBeOnTheScreen();
  });
});
