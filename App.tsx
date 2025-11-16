
import React, { useState, useCallback, useEffect } from 'react';
import { useGeminiLive } from './hooks/useGeminiLive';
import { ConnectionState, TranscriptEntry } from './types';
import { MicrophoneButton } from './components/MicrophoneButton';
import { Transcript } from './components/Transcript';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

const App: React.FC = () => {
  const {
    connectionState,
    transcript,
    error,
    startSession,
    stopSession,
  } = useGeminiLive();
  const [hasStarted, setHasStarted] = useState(false);

  const toggleConversation = useCallback(() => {
    if (connectionState === ConnectionState.CONNECTED) {
      stopSession();
    } else if (connectionState === ConnectionState.IDLE || connectionState === ConnectionState.DISCONNECTED || connectionState === ConnectionState.ERROR) {
      setHasStarted(true);
      startSession();
    }
  }, [connectionState, startSession, stopSession]);

  useEffect(() => {
    if (connectionState === ConnectionState.DISCONNECTED || connectionState === ConnectionState.ERROR) {
      setHasStarted(false);
    }
  }, [connectionState]);

  return (
    <div className="flex flex-col h-screen bg-gemini-grey-900 font-sans">
      <Header />
      <main className="flex-1 flex flex-col items-center justify-center p-4 overflow-hidden">
        <div className="w-full max-w-4xl h-full flex flex-col">
          {error && <div className="text-red-400 p-2 text-center rounded-md bg-red-900/50 mb-4 animate-fadeIn">{error}</div>}
          
          <div className="flex-1 overflow-y-auto mb-4 pr-2">
            {hasStarted || transcript.length > 0 ? (
              <Transcript transcript={transcript} />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-gemini-grey-300">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mb-4 opacity-50" viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1.2-9.1c0-.66.54-1.2 1.2-1.2s1.2.54 1.2 1.2v6.2c0 .66-.54 1.2-1.2 1.2s-1.2-.54-1.2-1.2V4.9z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
                  <p className="text-xl">Press the microphone to start the conversation.</p>
              </div>
            )}
          </div>
          
          <div className="flex justify-center items-center pt-4">
            <MicrophoneButton
              connectionState={connectionState}
              onClick={toggleConversation}
            />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default App;
