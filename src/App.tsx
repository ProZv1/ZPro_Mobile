import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider, useTheme } from './theme/ThemeContext';
import { I18nProvider } from './i18n/I18nContext';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { SyncProvider } from './context/SyncContext';
import { AppShell } from './components/shell/AppShell';

SplashScreen.preventAutoHideAsync().catch(() => {});

const RootContent: React.FC = () => {
  const { isHydrated } = useTheme();
  const { isLoaded } = useAppData();

  const ready = isHydrated && isLoaded;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return <AppShell />;
};

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <I18nProvider>
            <AppDataProvider>
              <SyncProvider>
                <RootContent />
              </SyncProvider>
            </AppDataProvider>
          </I18nProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
