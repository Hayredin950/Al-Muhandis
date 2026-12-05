import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Square, Play, Trash2, RotateCcw, X, Download, ScanText, CircleCheck, TriangleAlert, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  compareRecitation,
  createArabicRecognizer,
  speechRecognitionSupported,
  type RecitationComparison,
  type SpeechRecognitionLike,
} from "@/lib/speech-recognition";

interface RecitationRecorderProps {
  surahName?: string;
  ayahNumber?: number;
  arabicText?: string;
  onClose?: () => void;
}

type RecordingState = "idle" | "recording" | "recorded" | "playing";

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function RecitationRecorder({ surahName, ayahNumber, arabicText, onClose }: RecitationRecorderProps) {
  const [state, setState] = useState<RecordingState>("idle");
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animFrameRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Recitation check mode (Web Speech API) — practice aid only.
  const [mode, setMode] = useState<"record" | "check">("record");
  const [checking, setChecking] = useState(false);
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const [comparison, setComparison] = useState<RecitationComparison | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const heardRef = useRef("");
  const speechAvailable = speechRecognitionSupported();

  const startCheck = useCallback(() => {
    setCheckError(null);
    const recognizer = createArabicRecognizer();
    if (!recognizer) {
      setCheckError(
        "This browser does not expose the Web Speech API. Try Chrome or Edge; recording still works here.",
      );
      return;
    }
    heardRef.current = "";
    setHeard("");
    setInterim("");
    setComparison(null);
    setChecking(true);
    recognizerRef.current = recognizer;

    recognizer.onresult = (event) => {
      let finalText = heardRef.current;
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alternative = result?.[0];
        if (!alternative) continue;
        if (result.isFinal) {
          finalText = `${finalText} ${alternative.transcript}`.trim();
        } else {
          interimText += `${alternative.transcript} `;
        }
      }
      heardRef.current = finalText;
      setHeard(finalText);
      setInterim(interimText);
    };
    recognizer.onerror = (event) => {
      setCheckError(
        event.error === "not-allowed"
          ? "Microphone permission was denied."
          : `Speech recognition stopped: ${event.error}.`,
      );
      setChecking(false);
    };
    recognizer.onend = () => {
      setChecking(false);
      if (arabicText) {
        setComparison(compareRecitation(arabicText, heardRef.current));
      }
    };
    recognizer.start();
  }, [arabicText]);

  const stopCheck = useCallback(() => {
    recognizerRef.current?.stop();
    setChecking(false);
    if (arabicText) {
      setComparison(compareRecitation(arabicText, heardRef.current));
    }
  }, [arabicText]);

  const resetCheck = useCallback(() => {
    recognizerRef.current?.abort();
    recognizerRef.current = null;
    heardRef.current = "";
    setHeard("");
    setInterim("");
    setComparison(null);
    setCheckError(null);
    setChecking(false);
  }, []);

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => {
    cleanup();
    recognizerRef.current?.abort();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, []);

  const trackVolume = useCallback(() => {
    if (!analyserRef.current) return;
    const data = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(data);
    const avg = data.reduce((a, b) => a + b, 0) / data.length;
    setVolume(Math.min(100, Math.round((avg / 128) * 100)));
    animFrameRef.current = requestAnimationFrame(trackVolume);
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    chunksRef.current = [];
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setState("recorded");
        cleanup();
        setVolume(0);
      };

      mr.start(100);
      startTimeRef.current = Date.now();
      setState("recording");

      timerRef.current = setInterval(() => {
        setDuration(Date.now() - startTimeRef.current);
      }, 100);

      trackVolume();
    } catch (err) {
      setError("Microphone access denied. Please allow microphone permissions.");
      setState("idle");
    }
  }, [audioUrl, cleanup, trackVolume]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setDuration(Date.now() - startTimeRef.current);
  }, []);

  const playRecording = useCallback(() => {
    if (!audioUrl) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.onplay = () => setState("playing");
    audio.onended = () => setState("recorded");
    audio.onerror = () => setState("recorded");
    audio.play();
  }, [audioUrl]);

  const stopPlayback = useCallback(() => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.currentTime = 0;
    setState("recorded");
  }, []);

  const deleteRecording = useCallback(() => {
    audioRef.current?.pause();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setState("idle");
    setDuration(0);
  }, [audioUrl]);

  const downloadRecording = useCallback(() => {
    if (!audioUrl) return;
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `recitation-${surahName ?? "quran"}-${ayahNumber ?? ""}.webm`;
    a.click();
  }, [audioUrl, surahName, ayahNumber]);

  const bars = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div>
          <p className="font-semibold text-foreground text-sm">Recitation Recorder</p>
          {surahName && ayahNumber && (
            <p className="text-xs text-muted-foreground mt-0.5">{surahName} · Verse {ayahNumber}</p>
          )}
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-accent/30 text-muted-foreground hover:text-foreground transition-all">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-6">
        {arabicText && (
          <div className="p-4 rounded-xl bg-muted/20 border border-border mb-5 text-right" dir="rtl">
            <p className="text-foreground leading-loose" style={{ fontFamily: "'Amiri Quran', serif", fontSize: "1.4rem", lineHeight: 2 }}>
              {arabicText}
            </p>
          </div>
        )}

        {arabicText && (
          <div className="mb-4 flex rounded-xl border border-border bg-muted/20 p-1">
            <button
              onClick={() => setMode("record")}
              className={cn(
                "flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                mode === "record"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Record
            </button>
            <button
              onClick={() => setMode("check")}
              className={cn(
                "flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                mode === "check"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Check recitation
            </button>
          </div>
        )}

        {mode === "record" && (
          <>
        {/* Waveform visualizer */}
        <div className="flex items-center justify-center gap-1 mb-6 h-12">
          {bars.map((i) => {
            const isActive = state === "recording";
            const height = isActive
              ? Math.max(4, Math.random() * volume + 4)
              : state === "playing"
              ? Math.max(4, Math.sin((Date.now() / 100 + i) * 0.5) * 20 + 20)
              : 4;
            return (
              <motion.div
                key={i}
                animate={{ height: isActive ? `${height}px` : "4px" }}
                transition={{ duration: 0.1 }}
                className={cn(
                  "w-1.5 rounded-full",
                  state === "recording" ? "bg-red-400" :
                  state === "playing" ? "bg-primary" :
                  "bg-muted-foreground/30"
                )}
              />
            );
          })}
        </div>

        {/* Timer */}
        <div className="text-center mb-6">
          <p className={cn("text-4xl font-mono font-bold", state === "recording" ? "text-red-400" : "text-foreground")}>
            {formatTime(duration)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {state === "idle" && "Ready to record"}
            {state === "recording" && "Recording…"}
            {state === "recorded" && "Recording saved"}
            {state === "playing" && "Playing back…"}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 mb-4 text-xs text-destructive">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-3">
          {state === "idle" && (
            <button
              onClick={startRecording}
              className="w-16 h-16 rounded-full bg-red-500/10 border-2 border-red-500/40 hover:bg-red-500/20 hover:border-red-500/60 flex items-center justify-center transition-all group"
            >
              <Mic className="w-7 h-7 text-red-400 group-hover:scale-110 transition-transform" />
            </button>
          )}

          {state === "recording" && (
            <button
              onClick={stopRecording}
              className="w-16 h-16 rounded-full bg-red-500 border-2 border-red-400 flex items-center justify-center transition-all relative"
            >
              <div className="absolute inset-0 rounded-full bg-red-400/30 animate-ping" />
              <Square className="w-7 h-7 text-white" fill="white" />
            </button>
          )}

          {(state === "recorded" || state === "playing") && (
            <>
              <button
                onClick={deleteRecording}
                className="w-10 h-10 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              {state === "recorded" ? (
                <button
                  onClick={playRecording}
                  className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/30 hover:bg-primary/20 flex items-center justify-center transition-all"
                >
                  <Play className="w-7 h-7 text-primary" fill="currentColor" />
                </button>
              ) : (
                <button
                  onClick={stopPlayback}
                  className="w-16 h-16 rounded-full bg-primary border-2 border-primary/60 flex items-center justify-center transition-all"
                >
                  <Square className="w-7 h-7 text-primary-foreground" fill="white" />
                </button>
              )}

              <button
                onClick={downloadRecording}
                className="w-10 h-10 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {state === "recorded" && (
          <div className="mt-4 text-center">
            <button
              onClick={() => { deleteRecording(); startRecording(); }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-all mx-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Record again
            </button>
          </div>
        )}
          </>
        )}

        {mode === "check" && (
          <div>
            {!speechAvailable ? (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-500">
                Live speech recognition is not available in this browser. Recording
                still works. Try Chrome or Edge for the recitation check; the check
                is a practice aid, not a tajweed ruling.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-3">
                  {!checking ? (
                    <button
                      onClick={startCheck}
                      className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-5 py-2.5 text-sm font-semibold text-primary transition-all hover:bg-primary/20"
                    >
                      <ScanText className="h-4 w-4" />
                      Start check
                    </button>
                  ) : (
                    <button
                      onClick={stopCheck}
                      className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition-all"
                    >
                      <Square className="h-4 w-4" fill="white" />
                      Stop
                    </button>
                  )}
                  {(heard || comparison) && (
                    <button
                      onClick={resetCheck}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs text-muted-foreground transition-all hover:text-foreground"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                </div>

                {checking && (
                  <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Listening… recite the verse, then press Stop.
                  </p>
                )}

                {(heard || interim) && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/10 p-3" dir="rtl">
                    <p className="mb-1 text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                      Heard
                    </p>
                    <p
                      className="text-sm leading-relaxed text-foreground"
                      style={{ fontFamily: "'Amiri', serif" }}
                    >
                      {heard}{" "}
                      <span className="text-muted-foreground/60">{interim}</span>
                    </p>
                  </div>
                )}

                {comparison && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2">
                      <span className="text-xs font-semibold text-foreground">
                        Word coverage
                      </span>
                      <span
                        className={cn(
                          "font-mono text-sm font-bold",
                          comparison.coverage >= 80
                            ? "text-emerald-400"
                            : comparison.coverage >= 50
                              ? "text-amber-400"
                              : "text-red-400",
                        )}
                      >
                        {comparison.coverage}%
                      </span>
                    </div>

                    {comparison.missed.length === 0 && comparison.extra.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs text-emerald-400">
                        <CircleCheck className="h-3.5 w-3.5 shrink-0" />
                        Every expected word was heard.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {comparison.missed.length > 0 && (
                          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
                            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                              <TriangleAlert className="h-3 w-3" />
                              Not heard ({comparison.missed.length})
                            </p>
                            <p
                              dir="rtl"
                              className="text-sm leading-relaxed text-amber-400/90"
                              style={{ fontFamily: "'Amiri', serif" }}
                            >
                              {comparison.missed.join(" ")}
                            </p>
                          </div>
                        )}
                        {comparison.extra.length > 0 && (
                          <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-3">
                            <p className="mb-1 text-[11px] font-semibold text-sky-400">
                              Extra words heard ({comparison.extra.length})
                            </p>
                            <p
                              dir="rtl"
                              className="text-sm leading-relaxed text-sky-400/90"
                              style={{ fontFamily: "'Amiri', serif" }}
                            >
                              {comparison.extra.join(" ")}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <p className="text-[10px] leading-relaxed text-muted-foreground">
                      Practice aid only. Browser speech recognition can miss words
                      or hear the wrong ones. It is not a tajweed ruling and not a
                      substitute for a qualified teacher.
                    </p>
                  </div>
                )}

                {checkError && (
                  <p className="mt-3 text-xs text-red-400">{checkError}</p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
