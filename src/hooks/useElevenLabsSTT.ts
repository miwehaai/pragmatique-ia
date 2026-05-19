import { useState, useCallback, useRef } from 'react';
import { useScribe, CommitStrategy } from '@elevenlabs/react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from "@/lib/logger";

interface UseElevenLabsSTTOptions {
  onResult?: (transcript: string) => void;
  onError?: (error: string) => void;
}

interface UseElevenLabsSTTReturn {
  isListening: boolean;
  isConnecting: boolean;
  isSupported: boolean;
  transcript: string;
  startListening: () => Promise<void>;
  stopListening: () => void;
  toggleListening: () => void;
  resetTranscript: () => void;
}

export function useElevenLabsSTT(options: UseElevenLabsSTTOptions = {}): UseElevenLabsSTTReturn {
  const { onResult, onError } = options;
  
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState('');
  const transcriptRef = useRef('');

  const scribe = useScribe({
    modelId: 'scribe_v2_realtime',
    commitStrategy: CommitStrategy.VAD,
    onPartialTranscript: (data) => {
      logger.debug('Partial transcript:', data.text);
    },
    onCommittedTranscript: (data) => {
      logger.debug('Committed transcript:', data.text);
      const newText = data.text.trim();
      if (newText) {
        transcriptRef.current = transcriptRef.current 
          ? `${transcriptRef.current} ${newText}` 
          : newText;
        setTranscript(transcriptRef.current);
        onResult?.(newText);
      }
    },
  });

  const startListening = useCallback(async () => {
    if (scribe.isConnected) return;
    
    setIsConnecting(true);
    transcriptRef.current = '';
    setTranscript('');
    
    try {
      // Get token from edge function
      const { data, error } = await supabase.functions.invoke('elevenlabs-scribe-token');
      
      if (error) {
        throw new Error(error.message || 'Failed to get scribe token');
      }
      
      if (!data?.token) {
        throw new Error('No token received from server');
      }

      logger.debug('Connecting to ElevenLabs Scribe...');
      
      // Connect with microphone
      await scribe.connect({
        token: data.token,
        microphone: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      
      logger.debug('Connected to ElevenLabs Scribe');
    } catch (error) {
      console.error('Failed to start listening:', error);
      const message = error instanceof Error ? error.message : 'Erreur de connexion au service vocal';
      
      if (onError) {
        onError(message);
      } else {
        toast.error(message);
      }
    } finally {
      setIsConnecting(false);
    }
  }, [scribe, onError]);

  const stopListening = useCallback(() => {
    if (scribe.isConnected) {
      scribe.disconnect();
      logger.debug('Disconnected from ElevenLabs Scribe');
    }
  }, [scribe]);

  const toggleListening = useCallback(() => {
    if (scribe.isConnected) {
      stopListening();
    } else {
      startListening();
    }
  }, [scribe.isConnected, startListening, stopListening]);

  const resetTranscript = useCallback(() => {
    transcriptRef.current = '';
    setTranscript('');
  }, []);

  return {
    isListening: scribe.isConnected,
    isConnecting,
    isSupported: true, // ElevenLabs works on all modern browsers
    transcript,
    startListening,
    stopListening,
    toggleListening,
    resetTranscript,
  };
}
