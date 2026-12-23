import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { expo } from '../app.json';
import { HomeScreen } from '../src/ui/home/HomeScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const renderHome = () =>
  render(
    <HomeScreen canResume={false} onResume={jest.fn()} onNewGame={jest.fn()} />,
  );

describe('About', () => {
  it('opens from the menu and closes again', () => {
    renderHome();
    fireEvent.press(screen.getByText('About'));
    expect(screen.getByText(`Version ${expo.version}`)).toBeOnTheScreen();

    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('About Bloktris')).toBeNull();
  });

  it('puts the version in the feedback link', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    renderHome();
    fireEvent.press(screen.getByText('About'));
    fireEvent.press(screen.getByText('Send feedback'));
    expect(decodeURIComponent(openURL.mock.calls[0][0])).toContain(
      `Bloktris v${expo.version}`,
    );
  });
});
