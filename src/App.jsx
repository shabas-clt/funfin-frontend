import AppRoutes from './routes/AppRoutes';
import { BootProvider } from './components/console/BootScreen';

function App() {
  return (
    <BootProvider>
      <AppRoutes />
    </BootProvider>
  );
}

export default App;
