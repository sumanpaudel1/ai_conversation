
import React, { useEffect, useRef } from 'react';
import { TranscriptEntry } from '../types';

interface TranscriptProps {
  transcript: TranscriptEntry[];
}

export const Transcript: React.FC<TranscriptProps> = ({ transcript }) => {
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  return (
    <div className="space-y-6">
      {transcript.map((entry, index) => (
        <div
          key={index}
          className={`flex items-start gap-4 animate-fadeIn ${
            entry.author === 'user' ? 'justify-end' : 'justify-start'
          }`}
        >
          {entry.author === 'model' && (
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gemini-blue flex items-center justify-center text-white font-bold text-sm">
              AI
            </div>
          )}
          <div
            className={`max-w-xl rounded-2xl p-4 text-white ${
              entry.author === 'user'
                ? 'bg-gemini-blue rounded-br-none'
                : 'bg-gemini-grey-800 rounded-bl-none'
            }`}
          >
            <p className="whitespace-pre-wrap">{entry.text}</p>
            {entry.sources && entry.sources.length > 0 && (
              <div className="mt-4 pt-3 border-t border-gemini-grey-700">
                <h4 className="text-xs font-semibold text-gemini-grey-300 mb-2">Sources:</h4>
                <ul className="space-y-1">
                  {entry.sources.map((source, i) => (
                    <li key={i}>
                      <a
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-400 hover:underline break-all"
                      >
                        {i + 1}. {source.title || source.uri}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {entry.author === 'user' && (
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gemini-grey-800 flex items-center justify-center text-gemini-grey-300 font-bold text-sm">
              You
            </div>
          )}
        </div>
      ))}
      <div ref={endOfMessagesRef} />
    </div>
  );
};
