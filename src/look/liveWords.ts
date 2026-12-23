// One spoken answer, from the microphone to AssemblyAI and back as words while the person speaks.

export const SOCKET = "wss://streaming.eu.assemblyai.com/v3/ws";
export const MODEL = "assemblyai-stt-3-7-realtime";
const LAST_WORDS_WITHIN_MS = 5_000;

/** The messages we read, from AssemblyAI's streaming API. */
interface TurnMessage {
  type: "Turn";
  turn_order: number;
  transcript: string;
}

/** Puts each version of a turn over the one before, because words change until a turn ends. */
export function wordsSoFar(turns: Map<number, string>, message: unknown): string {
  if (isTurn(message)) turns.set(message.turn_order, message.transcript.trim());
  return [...turns.entries()]
    .sort(([first], [second]) => first - second)
    .map(([, words]) => words)
    .filter((words) => words !== "")
    .join(" ");
}

function isTurn(message: unknown): message is TurnMessage {
  return typeOf(message) === "Turn";
}

function typeOf(message: unknown): unknown {
  return typeof message === "object" && message !== null && "type" in message ? message.type : null;
}

export interface Listening {
  /** Ends the recording. The last words can still arrive after it. */
  stop: () => void;
  /** Ends everything at once and reports nothing more. */
  drop: () => void;
}

export interface ListenOptions {
  microphone: MediaStream;
  /** Asked for once the microphone is on. What is said before it comes is kept and sent after it. */
  getToken: () => Promise<string>;
  onWords: (words: string) => void;
  /** Called once, when nothing more will come. With the error when no token came. */
  onEnd: (error?: unknown) => void;
}

export async function listen({ microphone, getToken, onWords, onEnd }: ListenOptions): Promise<Listening> {
  const sound = new AudioContext();
  const closeMicrophone = () => {
    for (const track of microphone.getTracks()) track.stop();
    sound.close().catch(() => {}); // it refuses when it is closed already
  };
  let pieces: AudioWorkletNode;
  try {
    // A file of its own: not every browser is known to load a worklet from a data: address.
    await sound.audioWorklet.addModule(new URL("./micWorklet.js?no-inline", import.meta.url));
    pieces = new AudioWorkletNode(sound, "microphone");
    // Browsers run only what leads to the speakers. Nothing is written there, so it stays silent.
    sound.createMediaStreamSource(microphone).connect(pieces).connect(sound.destination);
  } catch (error) {
    closeMicrophone();
    throw error;
  }
  sound.resume().catch(() => {}); // without it a paused context hears nothing

  let socket: WebSocket | null = null;
  const early: Int16Array<ArrayBuffer>[] = []; // said before the connection was open
  const turns = new Map<number, string>();
  let hasEnded = false;
  let isStopped = false;

  const end = (error?: unknown) => {
    if (hasEnded) return;
    hasEnded = true;
    closeMicrophone();
    socket?.close();
    onEnd(error);
  };
  const sayGoodbye = () => socket?.send(JSON.stringify({ type: "Terminate" }));

  pieces.port.onmessage = ({ data }: MessageEvent<Int16Array<ArrayBuffer>>) => {
    if (isStopped) return;
    if (socket?.readyState === WebSocket.OPEN) socket.send(data);
    else early.push(data);
  };

  const connect = (key: string) => {
    if (hasEnded) return;
    const query = new URLSearchParams({
      token: key,
      speech_model: MODEL,
      sample_rate: String(sound.sampleRate),
      encoding: "pcm_s16le",
      language_codes: '["en"]', // otherwise an accent can come back as another language
      // Never send the page's terms as key terms: the model would then hear words nobody said.
    });
    const opened = new WebSocket(`${SOCKET}?${query}`);
    socket = opened;
    opened.onopen = () => {
      for (const piece of early) opened.send(piece);
      if (isStopped) sayGoodbye();
    };
    opened.onmessage = ({ data }: MessageEvent<string>) => {
      if (hasEnded) return;
      const message: unknown = JSON.parse(data);
      if (typeOf(message) === "Turn") onWords(wordsSoFar(turns, message));
      if (typeOf(message) === "Termination") end();
    };
    opened.onclose = () => end();
  };
  getToken().then(connect).catch(end);

  return {
    stop: () => {
      if (isStopped) return;
      isStopped = true;
      closeMicrophone();
      if (socket?.readyState === WebSocket.OPEN) sayGoodbye();
      setTimeout(end, LAST_WORDS_WITHIN_MS);
    },
    drop: () => {
      hasEnded = true;
      isStopped = true;
      closeMicrophone();
      // Without the goodbye the session would stay open, and be billed, for a minute.
      if (socket?.readyState === WebSocket.OPEN) sayGoodbye();
      socket?.close();
    },
  };
}
