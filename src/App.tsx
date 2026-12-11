import ElectricJelly from './components/scene/ElectricJelly';
import { CreditsScene } from './components/scene/CreditsScene';

function App() {
  if (
    import.meta.env.DEV &&
    (import.meta.env.MODE === 'jelly' ||
      new URLSearchParams(location.search).get('jf-motion') === 'showcase')
  )
    return <ElectricJelly />;
  return <CreditsScene />;
}

export default App;
