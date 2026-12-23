import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { listen, wordsSoFar } from "../../src/look/liveWords.ts";

const turn = (order: number, transcript: string) => ({ type: "Turn", turn_order: order, transcript });

test("a turn replaces its earlier version, and turns follow each other in order", () => {
  const turns = new Map<number, string>();
  assert.equal(wordsSoFar(turns, turn(0, "She does the monk")), "She does the monk");
  assert.equal(wordsSoFar(turns, turn(0, "She does the month-end close.")), "She does the month-end close.");
  assert.equal(wordsSoFar(turns, turn(1, " Payroll ")), "She does the month-end close. Payroll");
  assert.equal(wordsSoFar(turns, turn(2, "")), "She does the month-end close. Payroll");
});

test("other messages change nothing", () => {
  const turns = new Map([[0, "Xero"]]);
  for (const message of [{ type: "Begin", id: "1" }, { type: "Termination" }, null, "Turn", {}]) {
    assert.equal(wordsSoFar(turns, message), "Xero");
  }
});

// A browser with a microphone and a connection that do what the test says.
let socket: FakeSocket;
let sayPiece: (piece: Int16Array) => void;
let isMicrophoneOn: boolean;
let loadWorklet: () => Promise<void>;

class FakeSocket {
  static readonly OPEN = 1;
  readyState = 0;
  sent: unknown[] = [];
  isClosed = false;
  onopen = () => {};
  onclose = () => {};
  onmessage = (_: { data: string }) => {};
  readonly address: string;
  constructor(address: string) {
    this.address = address;
    socket = this;
  }
  send(data: unknown) {
    this.sent.push(typeof data === "string" ? JSON.parse(data) : data);
  }
  close() {
    this.isClosed = true;
  }
  open() {
    this.readyState = 1;
    this.onopen();
  }
  receive(message: object) {
    this.onmessage({ data: JSON.stringify(message) });
  }
}

class FakeContext {
  sampleRate = 48_000;
  audioWorklet = { addModule: () => loadWorklet() };
  createMediaStreamSource = () => ({ connect: (node: object) => node });
  resume = async () => {};
  close = async () => {};
}

class FakeNode {
  port = {};
  connect = () => {};
  constructor() {
    sayPiece = (data) => (this.port as MessagePort).onmessage?.({ data } as MessageEvent);
  }
}

Object.assign(globalThis, { WebSocket: FakeSocket, AudioContext: FakeContext, AudioWorkletNode: FakeNode });

const GOODBYE = { type: "Terminate" };

beforeEach(() => {
  isMicrophoneOn = true;
  loadWorklet = async () => {};
});

async function startListening() {
  const track = { stop: () => (isMicrophoneOn = false) };
  const microphone = { getTracks: () => [track] } as unknown as MediaStream;
  const heard: string[] = [];
  const onEnd = mock.fn();
  const session = await listen({ microphone, token: "t", onWords: (words) => heard.push(words), onEnd });
  return { session, heard, onEnd };
}

test("what was said before the connection was open is sent first, also after a stop", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { session, heard, onEnd } = await startListening();
  const [first, second] = [new Int16Array([1]), new Int16Array([2])];
  sayPiece(first);
  sayPiece(second);
  session.stop();
  assert.equal(isMicrophoneOn, false);
  sayPiece(new Int16Array([3]));
  assert.deepEqual(socket.sent, []);
  socket.open();
  assert.deepEqual(socket.sent, [first, second, GOODBYE]);
  // The last words still count. Then it is over, once.
  socket.receive(turn(0, "Payroll"));
  socket.receive({ type: "Termination" });
  socket.onclose();
  assert.deepEqual(heard, ["Payroll"]);
  assert.equal(onEnd.mock.callCount(), 1);
  assert.equal(socket.isClosed, true);
});

test("the connection goes to the EU servers and names no term of the page", async () => {
  await startListening();
  const { host, searchParams } = new URL(socket.address);
  assert.equal(host, "streaming.eu.assemblyai.com");
  assert.deepEqual(Object.fromEntries(searchParams), {
    token: "t",
    speech_model: "assemblyai-stt-3-7-realtime",
    sample_rate: "48000",
    encoding: "pcm_s16le",
    language_codes: '["en"]',
  });
});

test("without an answer to the goodbye it ends after five seconds", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { session, onEnd } = await startListening();
  socket.open();
  session.stop();
  t.mock.timers.tick(4_999);
  assert.equal(onEnd.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.equal(onEnd.mock.callCount(), 1);
  assert.equal(socket.isClosed, true);
});

test("when the server closes first, the microphone goes off", async () => {
  const { onEnd } = await startListening();
  socket.open();
  socket.onclose();
  assert.equal(isMicrophoneOn, false);
  assert.equal(onEnd.mock.callCount(), 1);
});

test("leaving says goodbye, closes everything and reports nothing more", async () => {
  const { session, heard, onEnd } = await startListening();
  socket.open();
  session.drop();
  assert.deepEqual(socket.sent, [GOODBYE]);
  assert.equal(socket.isClosed, true);
  assert.equal(isMicrophoneOn, false);
  socket.receive(turn(0, "Payroll"));
  socket.onclose();
  assert.deepEqual(heard, []);
  assert.equal(onEnd.mock.callCount(), 0);
});

test("a browser that cannot load the audio code turns the microphone off", async () => {
  loadWorklet = () => Promise.reject(new Error("not loaded"));
  await assert.rejects(startListening());
  assert.equal(isMicrophoneOn, false);
});
