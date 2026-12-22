import { useEffect, useState } from "react";
import { Button } from "../ui/index.ts";

// Some browsers also offer voices that send the text to a server. Those are never used.
function localEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.localService && voice.lang.startsWith("en"));
  return voices.find((voice) => voice.default) ?? voices[0] ?? null;
}

/** Reads the summary aloud with the browser's own speech, where the browser has one. */
export function HearIt({ script }: { script: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const speech = window.speechSynthesis;
    // The list of voices is often empty until the browser reports it.
    const findVoice = () => setVoice(localEnglishVoice());
    findVoice();
    speech.addEventListener("voiceschanged", findVoice);
    return () => {
      speech.removeEventListener("voiceschanged", findVoice);
      speech.cancel();
    };
  }, []);

  if (voice === null) return null;

  const toggle = () => {
    // Stops this page's speech, and anything another page left in the queue.
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  return (
    <div className="cluster">
      <Button variant="quiet" onClick={toggle}>
        {speaking ? "Stop" : "Hear it"}
      </Button>
      <span className="muted">Your device's voice</span>
    </div>
  );
}
