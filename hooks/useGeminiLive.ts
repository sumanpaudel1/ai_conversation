import { useState, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality, Blob, GroundingChunk } from "@google/genai";
import { ConnectionState, TranscriptEntry, Source } from '../types';
import { encode, decode, decodeAudioData } from '../utils/audio';

const AUDIO_SAMPLE_RATE = 16000;
const MODEL_SAMPLE_RATE = 24000;
const SCRIPT_PROCESSOR_BUFFER_SIZE = 4096;

export const useGeminiLive = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.IDLE);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  
  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');
  const currentGroundingChunksRef = useRef<GroundingChunk[]>([]);

  const stopAudioProcessing = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    scriptProcessorRef.current?.disconnect();
    mediaStreamSourceRef.current?.disconnect();
    inputAudioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current?.close().catch(console.error);

    mediaStreamRef.current = null;
    scriptProcessorRef.current = null;
    mediaStreamSourceRef.current = null;
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
  }, []);

  const stopSession = useCallback(async () => {
    try {
      if (sessionPromiseRef.current) {
        const session = await sessionPromiseRef.current;
        session.close();
        sessionPromiseRef.current = null;
      }
    } catch (e) {
      console.error('Error closing session:', e);
      setError('Failed to close session cleanly.');
    } finally {
      stopAudioProcessing();
      for (const source of audioSourcesRef.current.values()) {
          source.stop();
      }
      audioSourcesRef.current.clear();
      nextStartTimeRef.current = 0;
      setConnectionState(ConnectionState.DISCONNECTED);
    }
  }, [stopAudioProcessing]);


  const startSession = useCallback(async () => {
    setConnectionState(ConnectionState.CONNECTING);
    setError(null);
    setTranscript([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Fix for: Property 'webkitAudioContext' does not exist on type 'Window & typeof globalThis'. Did you mean 'AudioContext'?
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      inputAudioContextRef.current = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
      outputAudioContextRef.current = new AudioContext({ sampleRate: MODEL_SAMPLE_RATE });

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ googleSearch: {} }],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'You are a highly intelligent and helpful conversational AI. You can search the web to provide up-to-date and comprehensive answers. Keep your responses concise and natural.'
        },
        callbacks: {
          onopen: () => {
            setConnectionState(ConnectionState.CONNECTED);
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            mediaStreamSourceRef.current = source;
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(SCRIPT_PROCESSOR_BUFFER_SIZE, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob: Blob = {
                  data: encode(new Uint8Array(new Int16Array(inputData.map(x => x * 32768)).buffer)),
                  mimeType: 'audio/pcm;rate=16000',
              };
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                }).catch(e => console.error("Error sending audio:", e));
              }
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              currentInputTranscriptionRef.current += text;
            }
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              currentOutputTranscriptionRef.current += text;
            }

            if (message.serverContent?.modelTurn?.parts[0]?.inlineData?.data) {
              const audioData = message.serverContent.modelTurn.parts[0].inlineData.data;
              const ctx = outputAudioContextRef.current!;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(decode(audioData), ctx, MODEL_SAMPLE_RATE, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              
              source.addEventListener('ended', () => {
                  audioSourcesRef.current.delete(source);
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
                for (const source of audioSourcesRef.current.values()) {
                    source.stop();
                }
                audioSourcesRef.current.clear();
                nextStartTimeRef.current = 0;
            }
            
            if (message.groundingMetadata?.groundingChunks) {
                currentGroundingChunksRef.current.push(...message.groundingMetadata.groundingChunks);
            }

            if (message.serverContent?.turnComplete) {
              const finalInput = currentInputTranscriptionRef.current.trim();
              const finalOutput = currentOutputTranscriptionRef.current.trim();
              
              const sources: Source[] = currentGroundingChunksRef.current
                .map(chunk => chunk.web)
                .filter((web): web is { uri: string; title: string } => !!web && !!web.uri && !!web.title);

              setTranscript(prev => {
                let newTranscript = [...prev];
                if (finalInput) {
                  newTranscript.push({ author: 'user', text: finalInput });
                }
                if (finalOutput) {
                  newTranscript.push({ author: 'model', text: finalOutput, sources: sources.length > 0 ? sources : undefined });
                }
                return newTranscript;
              });

              currentInputTranscriptionRef.current = '';
              currentOutputTranscriptionRef.current = '';
              currentGroundingChunksRef.current = [];
            }
          },
          onerror: (e) => {
            console.error('Session error:', e);
            setError('A connection error occurred. Please try again.');
            setConnectionState(ConnectionState.ERROR);
            stopAudioProcessing();
          },
          onclose: () => {
            setConnectionState(ConnectionState.DISCONNECTED);
            stopAudioProcessing();
          },
        },
      });
    } catch (e) {
      console.error('Failed to start session:', e);
      setError('Could not access microphone. Please grant permission and try again.');
      setConnectionState(ConnectionState.ERROR);
    }
  }, [stopAudioProcessing]);

  return { connectionState, transcript, error, startSession, stopSession };
};
