import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from './src/GameProvider';
import { isResumable } from './src/state/reducer';
import { initSfx } from './src/sfx';
import { HUD } from './src/ui/HUD';
import { useAppFonts } from './src/ui/fonts';
import { HomeScreen } from './src/ui/home/HomeScreen';
import { matchSummary } from './src/ui/home/matchSummary';
import { usePalette } from './src/ui/theme';

const Home: React.FC = () => {
  const pal = usePalette();
  const { state, dispatch } = useGame();
  const [mode, setMode] = useState<1 | 4 | null>(null);
  const [screen, setScreen] = useState<'home' | 'game'>('home');

  useEffect(() => {
    initSfx();
  }, []);

  // Start a brand-new match only when user picked a mode
  useEffect(() => {
    if (mode) dispatch({ type: 'START', humans: mode });
  }, [mode, dispatch]);

  // Menu
  if (screen === 'home') {
    // Offer Resume for a started, unfinished match: one loaded from storage
    // at launch, or the one the player just left via Home.
    return (
      <HomeScreen
        canResume={isResumable(state)}
        resumeSummary={matchSummary(state)}
        onResume={() => setScreen('game')} // no START: keeps the loaded match
        onNewGame={(humans) => {
          setMode(humans);
          setScreen('game');
        }}
      />
    );
  }

  // Wait one render until START has populated players
  if (state.players.length < 4) {
    return (
      <View style={[styles.waitContainer, { backgroundColor: pal.boardBg }]}>
        <Text style={[styles.subtitle, { color: pal.text }]}>
          Setting up game…
        </Text>
      </View>
    );
  }

  // Game
  return (
    <ScrollView contentContainerStyle={styles.fullGrow}>
      <View style={[styles.gameContainer, { backgroundColor: pal.boardBg }]}>
        <HUD
          onExitHome={() => {
            setScreen('home');
            setMode(null);
          }}
        />
      </View>
    </ScrollView>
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
  subtitle: {
    opacity: 0.8,
  },
  waitContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
