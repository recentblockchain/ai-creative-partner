/**
 * Iarthm — on-device chat with local GGUF language models.
 * No backend, no accounts, no remote inference, no analytics.
 *
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ensureStorageDirs } from './src/modules/storage/paths';

function ThemedStatusBar(): React.JSX.Element {
  const { colors } = useTheme();
  return (
    <StatusBar
      barStyle={colors.mode === 'dark' ? 'light-content' : 'dark-content'}
      backgroundColor={colors.background}
    />
  );
}

function App(): React.JSX.Element {
  useEffect(() => {
    ensureStorageDirs();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStatusBar />
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default App;
