import { AppProviders } from './app/providers.tsx';
import { AppRouter } from './app/router.tsx';

export function App(): JSX.Element {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
