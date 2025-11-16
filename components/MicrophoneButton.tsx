
import React from 'react';
import { ConnectionState } from '../types';

interface MicrophoneButtonProps {
  connectionState: ConnectionState;
  onClick: () => void;
}

const MicrophoneIcon: React.FC<{className?: string}> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
    </svg>
);

const StopIcon: React.FC<{className?: string}> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 6h12v12H6z"/>
    </svg>
);


const Spinner: React.FC<{className?: string}> = ({ className }) => (
    <svg className={`animate-spin ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);


export const MicrophoneButton: React.FC<MicrophoneButtonProps> = ({ connectionState, onClick }) => {
  const getButtonContent = () => {
    switch (connectionState) {
      case ConnectionState.CONNECTING:
        return {
          content: <Spinner className="h-8 w-8 text-white" />,
          label: "Connecting...",
          style: "bg-gray-500 cursor-not-allowed",
        };
      case ConnectionState.CONNECTED:
        return {
          content: <StopIcon className="h-8 w-8 text-white" />,
          label: "Stop Conversation",
          style: "bg-red-600 hover:bg-red-700 animate-pulse",
        };
      case ConnectionState.IDLE:
      case ConnectionState.DISCONNECTED:
      case ConnectionState.ERROR:
      default:
        return {
          content: <MicrophoneIcon className="h-8 w-8 text-white" />,
          label: "Start Conversation",
          style: "bg-gemini-blue hover:bg-gemini-dark-blue",
        };
    }
  };

  const { content, label, style } = getButtonContent();

  return (
    <button
      onClick={onClick}
      disabled={connectionState === ConnectionState.CONNECTING}
      className={`relative rounded-full p-6 transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-gemini-blue/50 shadow-lg ${style}`}
      aria-label={label}
    >
      {content}
    </button>
  );
};
