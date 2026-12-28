import { useEffect, useRef, useState } from "react";

export function useInterviewVoice(question, onTranscript) {
  const recognition = useRef(null);
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [remoteConsent, setRemoteConsent] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const localAvailable = Boolean(SpeechRec && "processLocally" in SpeechRec.prototype);

  function stopListening() {
    const current = recognition.current;
    recognition.current = null;
    current?.stop();
    setListening(false);
  }

  function speak() {
    if (!question || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setVoiceMessage("Text-to-speech is unavailable in this browser.");
      return;
    }
    stopListening();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(question));
  }

  function startListening() {
    if (!SpeechRec) return setVoiceMessage("Speech recognition is unavailable. Please type your answer.");
    if (!localAvailable && !remoteConsent) return setVoiceMessage("Enable browser speech processing below, or type your answer.");
    window.speechSynthesis?.cancel();
    const rec = new SpeechRec();
    if (localAvailable) rec.processLocally = true;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript + " ";
      onTranscript(text.trim());
    };
    rec.onerror = (event) => {
      setVoiceMessage(`Speech recognition unavailable (${event.error || "unknown error"}). You can type or retry.`);
      setListening(false);
    };
    rec.onend = () => {
      if (recognition.current === rec) recognition.current = null;
      setListening(false);
    };
    try {
      rec.start();
      recognition.current = rec;
      setListening(true);
      setVoiceMessage("Listening. Stop before editing your transcript.");
    } catch {
      setVoiceMessage("Microphone could not start. You can type or retry.");
    }
  }

  useEffect(() => {
    if (readAloud && question) speak();
    return () => {
      const rec = recognition.current;
      recognition.current = null;
      rec?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [question, readAloud]);

  return { listening, readAloud, setReadAloud, remoteConsent, setRemoteConsent, voiceMessage,
    supported: Boolean(SpeechRec), localAvailable, startListening, stopListening, speak };
}
