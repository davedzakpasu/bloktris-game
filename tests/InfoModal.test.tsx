import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { HelpModal } from '../src/ui/HelpModal';
import { AboutModal } from '../src/ui/home/AboutModal';
import { SettingsModal } from '../src/ui/SettingsModal';

describe.each([
  ['How to play', HelpModal],
  ['Settings', SettingsModal],
  ['About Bloktris', AboutModal],
])('%s', (title, Dialog) => {
  it('closes with the X or a tap outside', () => {
    const onClose = jest.fn();
    render(<Dialog open onClose={onClose} />);
    expect(screen.getByText(title)).toBeOnTheScreen();

    fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent(
      screen.getByTestId('modal-backdrop', { includeHiddenElements: true }),
      'responderRelease',
    );
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
