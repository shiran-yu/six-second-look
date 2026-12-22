import { useEffect, useState } from "react";
import { Button } from "../ui/index.ts";

/** Reads the summary aloud with the browser's own speech, where the browser has one. */
export function HearIt({ script }: { script: string }) {
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = "speechSynthesis" in window;

  useEffect(() => {
    if (!canSpeak) return;
    return () => window.speechSynthesis.cancel();
  }, [canSpeak]);

  if (!canSpeak) return null;

  const toggle = () => {
    // Stops this page's speech, and anything another page left in the queue.
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = "en";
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
      <span className="muted">Read in your device's voice.</span>
    </div>
  );
}
