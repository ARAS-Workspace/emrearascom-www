import React, { Suspense } from 'react';
import { Theme } from '@carbon/react';
import { LocaleProvider, ThemeProvider, useTheme } from '@shared/hooks';
import { SEOProvider } from '@shared/contexts/SEOContext';
import LoadingSpinner from '@shared/components/ui/LoadingSpinner';
import AppRouter from './router/browser';

const AppContent: React.FC = () => {
  const { theme } = useTheme();

  return (
    <Theme theme={theme}>
      <div className="app">
        <Suspense fallback={<LoadingSpinner fullscreen />}>
          <AppRouter />
        </Suspense>
      </div>
    </Theme>
  );
};

const App: React.FC = () => {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <SEOProvider>
          <AppContent />
        </SEOProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
};

export default App;
