import { Toaster } from 'react-hot-toast';
import VoiceAgent from './components/VoiceAgent';

function App() {
  return (
    <>
      <VoiceAgent />
      <Toaster position="top-right" />
    </>
  );
}

export default App;
