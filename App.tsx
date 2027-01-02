import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from './src/GameProvider';
import { useLanguage } from './src/i18n';
import { listenForInvitations, useInvitation } from './src/online/invite';
import { isResumable } from './src/state/reducer';
import { getSettings, loadSettings } from './src/settings';
import { initSfx } from './src/sfx';
import { HUD } from './src/ui/HUD';
import { useAppFonts } from './src/ui/fonts';
import { HomeScreen } from './src/ui/home/HomeScreen';
import { matchSummary } from './src/ui/home/matchSummary';
import { OnlineMatch } from './src/ui/online/OnlineMatch';
import { usePalette } from './src/ui/theme';

const Home: React.FC = () => {
  const { state, dispatch } = useGame();
  const [screen, setScreen] = useState<'home' | 'game' | 'online'>('home');

  // Coming back from a match, the camera swings back from the board.
  const played = useRef(false);

  useEffect(() => {
    initSfx();
    return listenForInvitations();
  }, []);

  // The home screen shows the way into the room. The match played here is
  // saved; one still at its dice roll is given up.
  const invited = useInvitation();
  useEffect(() => {
    if (!invited || screen !== 'game') return;
    dispatch({ type: 'CANCEL_ROLL' });
    played.current = true;
    setScreen('home');
  }, [invited, screen]);

  // Menu
  if (screen === 'home') {
    // Offer Resume for a started, unfinished match: one loaded from storage
    // at launch, or the one the player just left via Home.
    return (
      <HomeScreen
        canResume={isResumable(state)}
        resumeSummary={matchSummary(state)}
        resumeLevel={state.meta?.botLevel}
        match={state.history}
        returning={played.current}
        onResume={() => setScreen('game')} // no START: keeps the loaded match
        onNewGame={(humans, names) => {
          dispatch({
            type: 'START',
            humans,
            botLevel: getSettings().botLevel,
            names,
          });
          setScreen('game');
        }}
        onOnline={() => setScreen('online')}
      />
    );
  }

  // Game
  const goHome = () => {
    played.current = true;
    setScreen('home');
  };
  const match = (
    <FadeIn>
      {/* Scrolls only in windows too low for the board. */}
      <ScrollView alwaysBounceVertical={false}>
        <HUD onExitHome={goHome} />
      </ScrollView>
    </FadeIn>
  );
  return screen === 'online' ? (
    // Its own state: the match saved on this device stays as it is.
    <OnlineMatch onGone={goHome}>{match}</OnlineMatch>
  ) : (
    match
  );
};

/** Eases the match in where the home screen's camera left off. */
const FadeIn: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 260,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [opacity]);
  return (
    <Animated.View style={[styles.fullFlex, { opacity }]}>
      {children}
    </Animated.View>
  );
};

function Root() {
  return <Home />;
}

export default function App() {
  const pal = usePalette();
  const fontsReady = useAppFonts();
  // While the fonts load, so that the first frame is in the chosen language.
  useEffect(() => void loadSettings(), []);
  const language = useLanguage();
  // Screen readers and browsers go by the page's language.
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = language;
  }, [language]);
  // Hold the first frame until the display font is in (or failed), so
  // titles don't jump from the system font.
  if (!fontsReady) {
    return <View style={[styles.fullFlex, { backgroundColor: pal.boardBg }]} />;
  }
  return (
    <SafeAreaProvider>
      <GameProvider>
        {/* A plain View, not a SafeAreaView: screens pad themselves with
            useSafeAreaInsets (HomeScreen, useBoardLayout), and the app is
            portrait-only, so side insets don't arise. */}
        <View style={[styles.fullFlex, { backgroundColor: pal.boardBg }]}>
          <StatusBar style={pal.statusBarStyle} />
          <Root />
        </View>
      </GameProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fullFlex: {
    flex: 1,
  },
});
