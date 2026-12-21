import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider, useGame } from './src/GameProvider';
import { isResumable } from './src/state/reducer';
import { initSfx } from './src/sfx';
import { AppLogo } from './src/ui/AppLogo';
import { HUD } from './src/ui/HUD';
import { FONTS, useAppFonts } from './src/ui/fonts';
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
    const canResume = isResumable(state);
    return (
      <View style={[styles.homeContainer, { backgroundColor: pal.boardBg }]}>
        <AppLogo size={200} />
        <Text style={[styles.subtitle, { color: pal.text }]}>
          Claim the board, one corner at a time.
        </Text>
        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => {
              setMode(1);
              setScreen('game');
            }}
            style={[styles.button, { backgroundColor: pal.accent }]}
          >
            <Text style={[styles.buttonText, { color: pal.btnText }]}>
              1 Player vs Bots
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setMode(4);
              setScreen('game');
            }}
            style={[styles.button, { backgroundColor: pal.btnBg }]}
          >
            <Text style={[styles.buttonText, { color: pal.btnText }]}>
              4 Players (Hot-seat)
            </Text>
          </Pressable>
        </View>
        {canResume && (
          <Pressable
            onPress={() => setScreen('game')} // no START: keeps the loaded match
            style={[
              styles.resumeBtn,
              { backgroundColor: pal.btnBg, borderColor: pal.grid },
            ]}
          >
            <Text style={[styles.buttonText, { color: pal.btnText }]}>
              Resume match
            </Text>
          </Pressable>
        )}
      </View>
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
        <SafeAreaView
          style={[styles.fullFlex, { backgroundColor: pal.boardBg }]}
        >
          <StatusBar
            style={pal.statusBarStyle}
            translucent={true}
            backgroundColor={pal.boardBg}
          />
          <Root />
        </SafeAreaView>
      </GameProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    padding: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  buttonText: {
    fontFamily: FONTS.heading,
  },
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
  homeContainer: {
    alignItems: 'center',
    flex: 1,
    gap: 16,
    justifyContent: 'center',
  },
  resumeBtn: {
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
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
