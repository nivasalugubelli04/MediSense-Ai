import { useState, useRef, useEffect, useCallback } from 'react';
import { useToast } from '../context/ToastContext';

export function useVoiceInput({ lang = 'en-IN', onInterim, onFinal }) {
  const { showToast } = useToast();
  const [isRecording, setIsRecording] = useState(false);
  const [supported, setSupported] = useState(true);
  const recRef = useRef(null);
  const onInterimRef = useRef(onInterim);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onInterimRef.current = onInterim;
    onFinalRef.current = onFinal;
  }, [onInterim, onFinal]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;

    rec.onresult = (e) => {
      let interim = '';
      let finalStr = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalStr += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      if (interim && onInterimRef.current) onInterimRef.current(interim);
      if (finalStr) {
        if (onInterimRef.current) onInterimRef.current(finalStr);
        setIsRecording(false);
        setTimeout(() => {
          if (onFinalRef.current) onFinalRef.current(finalStr);
        }, 300);
      }
    };

    rec.onerror = (e) => {
      setIsRecording(false);
      if (e.error !== 'aborted') {
        showToast(`Voice error: ${e.error}. Try typing instead.`);
      }
    };

    rec.onend = () => {
      setIsRecording(false);
    };

    recRef.current = rec;
    return () => {
      try { rec.abort(); } catch {}
    };
  }, [lang, showToast]);

  const toggleVoice = useCallback(() => {
    if (!supported || !recRef.current) {
      showToast('Voice input not supported in this browser. Please type instead.');
      return;
    }
    if (isRecording) {
      setIsRecording(false);
      try { recRef.current.stop(); } catch {}
    } else {
      recRef.current.lang = lang;
      setIsRecording(true);
      try {
        recRef.current.start();
      } catch {
        setIsRecording(false);
      }
    }
  }, [supported, isRecording, lang, showToast]);

  return { isRecording, supported, toggleVoice };
}
