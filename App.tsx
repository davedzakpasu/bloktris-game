import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from './src/GameProvider';
import { isResumable } from './src/state/reducer';
import { loadSettings } from './src/settings';
import { initSfx } from './src/sfx';
import { HUD } from './src/ui/HUD';
import { useAppFonts } from './src/ui/fonts';
import { HomeScreen } from './src/ui/home/HomeScreen';
import { matchSummary } from './src/ui/home/matchSummary';
import { usePalette } from './src/ui/theme';

const Home: React.FC = () => {
  const pal = usePalette();
  const { state, dispatch } = useGame();
  const [screen, setScreen] = useState<'home' | 'game'>('home');

  // Coming back from a match, the camera swings back from the board.
  const played = useRef(false);

  useEffect(() => {
    void loadSettings();
    initSfx();
  }, []);

  // Menu
  if (screen === 'home') {
    // Offer Resume for a started, unfinished match: one loaded from storage
    // at launch, or the one the player just left via Home.
    return (
      <HomeScreen
        canResume={isResumable(state)}
        resumeSummary={matchSummary(state)}
        match={state.history}
        returning={played.current}
        onResume={() => setScreen('game')} // no START: keeps the loaded match
        onNewGame={(humans) => {
          dispatch({ type: 'START', humans });
          setScreen('game');
        }}
      />
    );
  }

  // Game
  return (
    <FadeIn>
      <ScrollView contentContainerStyle={styles.fullGrow}>
        <View style={[styles.gameContainer, { backgroundColor: pal.boardBg }]}>
          <HUD
            onExitHome={() => {
              played.current = true;
              setScreen('home');
            }}
          />
        </View>
      </ScrollView>
    </FadeIn>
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
  // Hold the first frame until the display font is in (or failed), so
  // titles don't jump from the system font.
  if (!fontsReady) {
    return <View style={[styles.fullFlex, { backgroundColor: pal.boardBg }]} />;
  }
  return (
    <SafeAreaProvider>
      <GameProvider>
        {/* A plain View, not a SafeAreaView: screens pad themselves with
            useSafeAreaInsets (TopBar, useBoardLayout), and the app is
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
  fullGrow: {
    flexGrow: 1,
  },
  gameContainer: {
    flex: 1,
    padding: 16,
  },
});
