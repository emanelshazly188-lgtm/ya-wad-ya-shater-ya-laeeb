import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useAuth } from './AuthContext';
import type { CompanionState, StudentProfile } from '../types';

interface CompanionContextValue {
  state: CompanionState;
  message: string;
  muted: boolean;
  minimized: boolean;
  hidden: boolean;
  speechRate: number;
  companionType: string;
  companionName: string;
  triggerReaction: (nextState: CompanionState, msg: string, autoSpeak?: boolean) => void;
  speakText: (text: string, langCode?: string) => void;
  stopSpeech: () => void;
  setMuted: (v: boolean) => void;
  setMinimized: (v: boolean) => void;
  setHidden: (v: boolean) => void;
  setSpeechRate: (r: number) => void;
}

const CompanionContext = createContext<CompanionContextValue | null>(null);

export function CompanionProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const [state, setState] = useState<CompanionState>('welcome');
  const [message, setMessage] = useState('أهلًا بيك في يا واد يا شاطر يا لعيب! تحب تدخل من أنهي باب؟');
  const [muted, setMuted] = useState(false);
  const [minimized, setMinimized] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  const studentProfile = user?.role === 'student' ? (profile as StudentProfile | null) : null;
  const companionType = studentProfile?.companion_type || 'robot';
  const companionName = studentProfile?.companion_name || 'زيكو';

  useEffect(() => {
    if (!user) {
      setState('welcome');
      setMessage('أهلًا بيك في يا واد يا شاطر يا لعيب! تحب تدخل من أنهي باب؟');
      setMinimized(true);
      return;
    }
    if (user.accessibility) {
      if (user.accessibility.audioEnabled === false) setMuted(true);
      if (user.accessibility.companionVisible === false) setHidden(true);
      if (user.accessibility.speechRate) setSpeechRate(user.accessibility.speechRate);
    }
  }, [user]);

  // Auto-collapse speech bubble after 8 seconds so it never stays blocking buttons
  useEffect(() => {
    if (minimized) return;
    const t = window.setTimeout(() => setMinimized(true), 8000);
    return () => window.clearTimeout(t);
  }, [minimized, message]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakText = useCallback(
    (text: string, langCode = 'ar-EG') => {
      if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = /[a-zA-Z]{4,}/.test(text) && !/[\u0600-\u06FF]/.test(text) ? 'en-US' : langCode;
        utter.rate = speechRate;
        window.speechSynthesis.speak(utter);
      } catch {
        // Non-blocking fallback: companion continues smoothly with text & animation
      }
    },
    [muted, speechRate]
  );

  const triggerReaction = useCallback(
    (nextState: CompanionState, msg: string, autoSpeak = false) => {
      setState(nextState);
      setMessage(msg);
      setMinimized(false);
      if (autoSpeak) speakText(msg);
    },
    [speakText]
  );

  return (
    <CompanionContext.Provider
      value={{
        state,
        message,
        muted,
        minimized,
        hidden,
        speechRate,
        companionType,
        companionName,
        triggerReaction,
        speakText,
        stopSpeech,
        setMuted,
        setMinimized,
        setHidden,
        setSpeechRate,
      }}
    >
      {children}
    </CompanionContext.Provider>
  );
}

export function useCompanion() {
  const ctx = useContext(CompanionContext);
  if (!ctx) throw new Error('useCompanion must be inside CompanionProvider');
  return ctx;
}
