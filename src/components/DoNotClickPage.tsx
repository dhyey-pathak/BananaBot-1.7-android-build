import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Award,
  Bomb,
  Check,
  Copy,
  Download,
  Eye,
  PhoneCall,
  Radiation,
  RotateCcw,
  Share2,
  ShieldAlert,
  Square,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import { BananaMark } from "./BananaArt";
import { ThinkingSticker, THINKING_STICKER_SRC } from "./ThinkingSticker";
import { emitComboAction, emitZineToast, unlockZineBadge } from "../lib/livelinessPrefs";
import {
  generateMissionRecapPng,
  loadMissionAssets,
  MISSION_SHARE_TEXT,
  MissionCanvasRecorder,
  type MissionAssets,
  type MissionBeatId,
  type MissionLogEntry,
  type MissionResult,
} from "../lib/missionRecorder";
import { triggerHaptic } from "../lib/zineMood";
import { playSfx } from "../utils/sfxEngine";
import type { MotionMode, PageId } from "../types";

export const DO_NOT_CLICK_SFX_SRC =
  "/assets/aistudio/dont-click-this-god-dam-button_174bd623.mp3";

export const NUKE_FLASHBANG_SFX_SRC =
  "/assets/aistudio/gah-dayum-flashbang-long_543c549b.mp3";

export const CHINA_CALL_AVATAR_SRC =
  "/assets/aistudio/download__13__363624e2.jpeg";

export const PHONE_LINGING_SFX_SRC =
  "/assets/aistudio/yo-phone-linging-67788_93ab65d8.mp3";

export const DEXTER_MORGAN_SFX_SRC =
  "/assets/aistudio/hello-dexter-morgan_4aa20da1.mp3";

export const CAPCUT_EXPLOSION_SFX_SRC =
  "/assets/aistudio/capcut-explosion-sound_59cf38ab.mp3";

type ButtonStage =
  | "idle"
  | "warning1"
  | "warning2"
  | "playing"
  | "exploding"
  | "aftermath"
  | "nuking"
  | "nukeAftermath"
  | "callingRinging"
  | "callingDexter"
  | "callingExploding"
  | "baddieAftermath";

interface DoNotClickPageProps {
  motionMode: MotionMode;
  onNavigate: (page: PageId) => void;
}

interface DebrisPiece {
  id: number;
  kind: "scrap" | "banana" | "sticker" | "stamp";
  label?: string;
  color: string;
  borderColor: string;
  dx: string;
  dy: string;
  rot: string;
  delay: string;
  duration: string;
  size: number;
  aspectW?: number;
  aspectH?: number;
}

const FALLBACK_EXPLOSION_MS = 6600;
const EXPLOSION_SETTLE_MS = 1650;
const NUKE_FALLBACK_MS = 22500;
const NUKE_BLAST_MS = 1900;
const NUKE_BLOCKED_FALLBACK_MS = 4500;
const RING_FALLBACK_MS = 15500;
const DEXTER_FALLBACK_MS = 6800;
const CAPCUT_EXPLOSION_FALLBACK_MS = 3200;
const BLOCKED_CLIP_FALLBACK_MS = 1800;

const BLAST_DEBRIS: DebrisPiece[] = [
  { id: 1, kind: "scrap", color: "#F5CE42", borderColor: "#242321", dx: "-42vw", dy: "-38vh", rot: "-520deg", delay: "0ms", duration: "1350ms", size: 28, aspectW: 38, aspectH: 22 },
  { id: 2, kind: "sticker", color: "#FFFBF2", borderColor: "#242321", dx: "36vw", dy: "-34vh", rot: "380deg", delay: "20ms", duration: "1450ms", size: 68 },
  { id: 3, kind: "banana", color: "#F5CE42", borderColor: "#242321", dx: "-34vw", dy: "36vh", rot: "-410deg", delay: "10ms", duration: "1400ms", size: 54 },
  { id: 4, kind: "stamp", label: "BOOM!", color: "#C84B2A", borderColor: "#242321", dx: "0vw", dy: "-42vh", rot: "16deg", delay: "0ms", duration: "1250ms", size: 24 },
  { id: 5, kind: "scrap", color: "#FFFBF2", borderColor: "#242321", dx: "44vw", dy: "16vh", rot: "610deg", delay: "35ms", duration: "1320ms", size: 26, aspectW: 34, aspectH: 18 },
  { id: 6, kind: "scrap", color: "#242321", borderColor: "#F5CE42", dx: "-48vw", dy: "-6vh", rot: "-330deg", delay: "15ms", duration: "1280ms", size: 24, aspectW: 32, aspectH: 20 },
  { id: 7, kind: "sticker", color: "#FFFBF2", borderColor: "#242321", dx: "-26vw", dy: "-44vh", rot: "-290deg", delay: "40ms", duration: "1520ms", size: 60 },
  { id: 8, kind: "banana", color: "#F5CE42", borderColor: "#242321", dx: "40vw", dy: "34vh", rot: "490deg", delay: "25ms", duration: "1480ms", size: 50 },
  { id: 9, kind: "stamp", label: "NOOO!", color: "#F5CE42", borderColor: "#242321", dx: "-38vw", dy: "14vh", rot: "-24deg", delay: "30ms", duration: "1360ms", size: 20 },
  { id: 10, kind: "scrap", color: "#F4EBDD", borderColor: "#242321", dx: "22vw", dy: "-46vh", rot: "440deg", delay: "50ms", duration: "1340ms", size: 24, aspectW: 36, aspectH: 20 },
  { id: 11, kind: "scrap", color: "#C84B2A", borderColor: "#242321", dx: "-14vw", dy: "44vh", rot: "-600deg", delay: "20ms", duration: "1420ms", size: 22, aspectW: 28, aspectH: 18 },
  { id: 12, kind: "stamp", label: "OOPS", color: "#FFF3B0", borderColor: "#242321", dx: "30vw", dy: "-14vh", rot: "22deg", delay: "45ms", duration: "1390ms", size: 19 },
  { id: 13, kind: "sticker", color: "#FFFBF2", borderColor: "#242321", dx: "16vw", dy: "42vh", rot: "340deg", delay: "15ms", duration: "1500ms", size: 64 },
  { id: 14, kind: "banana", color: "#F5CE42", borderColor: "#242321", dx: "-44vw", dy: "26vh", rot: "-320deg", delay: "40ms", duration: "1440ms", size: 46 },
  { id: 15, kind: "scrap", color: "#FFF3B0", borderColor: "#242321", dx: "46vw", dy: "-28vh", rot: "540deg", delay: "30ms", duration: "1310ms", size: 24, aspectW: 30, aspectH: 16 },
  { id: 16, kind: "scrap", color: "#856B4F", borderColor: "#242321", dx: "8vw", dy: "-48vh", rot: "-460deg", delay: "60ms", duration: "1380ms", size: 22, aspectW: 26, aspectH: 16 },
  { id: 17, kind: "stamp", label: "RIP", color: "#242321", borderColor: "#F5CE42", dx: "-18vw", dy: "-22vh", rot: "-18deg", delay: "35ms", duration: "1330ms", size: 20 },
  { id: 18, kind: "scrap", color: "#F5CE42", borderColor: "#242321", dx: "26vw", dy: "26vh", rot: "410deg", delay: "55ms", duration: "1400ms", size: 24, aspectW: 32, aspectH: 16 },
];

const NUKE_EXTRA_DEBRIS: DebrisPiece[] = [
  { id: 101, kind: "stamp", label: "GAH DAYUM!", color: "#FFFBF2", borderColor: "#242321", dx: "0vw", dy: "36vh", rot: "-8deg", delay: "0ms", duration: "1650ms", size: 22 },
  { id: 102, kind: "stamp", label: "BLINDED!", color: "#F5CE42", borderColor: "#242321", dx: "-32vw", dy: "-28vh", rot: "-22deg", delay: "40ms", duration: "1620ms", size: 21 },
  { id: 103, kind: "sticker", color: "#FFFBF2", borderColor: "#242321", dx: "44vw", dy: "-10vh", rot: "420deg", delay: "60ms", duration: "1750ms", size: 76 },
  { id: 104, kind: "banana", color: "#F5CE42", borderColor: "#242321", dx: "-12vw", dy: "-48vh", rot: "520deg", delay: "25ms", duration: "1700ms", size: 58 },
];

const CALL_EXTRA_DEBRIS: DebrisPiece[] = [
  { id: 201, kind: "stamp", label: "BADDIE!", color: "#C84B2A", borderColor: "#F5CE42", dx: "0vw", dy: "38vh", rot: "-6deg", delay: "0ms", duration: "1600ms", size: 22 },
  { id: 202, kind: "stamp", label: "LINGING!", color: "#F5CE42", borderColor: "#242321", dx: "-34vw", dy: "-24vh", rot: "-18deg", delay: "35ms", duration: "1520ms", size: 20 },
  { id: 203, kind: "sticker", color: "#FFFBF2", borderColor: "#242321", dx: "42vw", dy: "-12vh", rot: "390deg", delay: "50ms", duration: "1680ms", size: 72 },
];

function isReducedMotionActive(motionMode: MotionMode): boolean {
  if (motionMode === "reduced" || motionMode === "off") return true;
  if (typeof window === "undefined") return false;
  const htmlMotion = document.documentElement.dataset.motion;
  if (htmlMotion === "reduced" || htmlMotion === "off") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function computeFlashOpacity(progress01: number, reduced: boolean): number {
  const p = Math.max(0, Math.min(1, progress01));
  if (reduced) {
    return Math.max(0, (1 - p) * 0.34);
  }
  if (p < 0.08) return 0.99;
  if (p < 0.38) {
    const t = (p - 0.08) / 0.3;
    return 0.99 - t * 0.17;
  }
  const t = (p - 0.38) / 0.62;
  return Math.max(0, 0.82 * Math.pow(1 - t, 1.35));
}

function safeBuzz(pattern: number | number[], reduced: boolean) {
  if (reduced || typeof navigator === "undefined") return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // ignore unsupported vibration API
  }
}

function formatMissionTime(ms: number): string {
  const secs = Math.max(0, ms / 1000);
  if (secs < 60) return `${secs.toFixed(1)}s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function DoNotClickPage({ motionMode, onNavigate }: DoNotClickPageProps) {
  const [stage, setStage] = useState<ButtonStage>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [nukeProgress, setNukeProgress] = useState(0);
  const [callProgress, setCallProgress] = useState(0);
  const [nukeBlastActive, setNukeBlastActive] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [blastCount, setBlastCount] = useState(0);
  const [nukeCount, setNukeCount] = useState(0);
  const [callCount, setCallCount] = useState(0);
  const [reducedSnap, setReducedSnap] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Mission Recorder state
  const [recordEnabled, setRecordEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [missionFinalizing, setMissionFinalizing] = useState(false);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const nukeAudioRef = useRef<HTMLAudioElement | null>(null);
  const ringAudioRef = useRef<HTMLAudioElement | null>(null);
  const dexterAudioRef = useRef<HTMLAudioElement | null>(null);
  const capcutAudioRef = useRef<HTMLAudioElement | null>(null);

  const fallbackTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const nukeFallbackTimerRef = useRef<number | null>(null);
  const nukeBlastTimerRef = useRef<number | null>(null);
  const nukeRafRef = useRef<number | null>(null);
  const callFallbackTimerRef = useRef<number | null>(null);
  const vibrateIntervalRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const nukeStartTsRef = useRef<number>(0);
  const nukeDurationMsRef = useRef<number>(NUKE_FALLBACK_MS);

  const explodedRef = useRef(false);
  const nukeFinishedRef = useRef(false);
  const dexterStartedRef = useRef(false);
  const callExplodeStartedRef = useRef(false);
  const baddieFinishedRef = useRef(false);

  // Mission Recorder refs (avoid stale closures and guarantee Blob/stream cleanup)
  const recorderRef = useRef<MissionCanvasRecorder | null>(null);
  const assetsRef = useRef<MissionAssets>({ avatarImg: null, stickerImg: null });
  const missionStartTsRef = useRef<number>(0);
  const missionLogRef = useRef<MissionLogEntry[]>([]);
  const missionResultUrlRef = useRef<string | null>(null);
  const missionSessionRef = useRef<number>(0);
  const recordingActiveRef = useRef<boolean>(false);
  const unmountedRef = useRef<boolean>(false);

  const reduced = useMemo(() => isReducedMotionActive(motionMode), [motionMode, stage]);

  const clearAllTimers = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (nukeFallbackTimerRef.current !== null) {
      window.clearTimeout(nukeFallbackTimerRef.current);
      nukeFallbackTimerRef.current = null;
    }
    if (nukeBlastTimerRef.current !== null) {
      window.clearTimeout(nukeBlastTimerRef.current);
      nukeBlastTimerRef.current = null;
    }
    if (callFallbackTimerRef.current !== null) {
      window.clearTimeout(callFallbackTimerRef.current);
      callFallbackTimerRef.current = null;
    }
    if (vibrateIntervalRef.current !== null) {
      window.clearInterval(vibrateIntervalRef.current);
      vibrateIntervalRef.current = null;
    }
    if (nukeRafRef.current !== null) {
      window.cancelAnimationFrame(nukeRafRef.current);
      nukeRafRef.current = null;
    }
  }, []);

  const stopAudioEl = useCallback((el: HTMLAudioElement | null) => {
    if (!el) return;
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // ignore detached media errors
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    stopAudioEl(audioRef.current);
    stopAudioEl(nukeAudioRef.current);
    stopAudioEl(ringAudioRef.current);
    stopAudioEl(dexterAudioRef.current);
    stopAudioEl(capcutAudioRef.current);
    setAudioProgress(0);
    setNukeProgress(0);
    setCallProgress(0);
  }, [stopAudioEl]);

  const removeShakeClasses = useCallback(() => {
    if (typeof document !== "undefined") {
      const root = document.getElementById("root");
      root?.classList.remove("bb-dnc-shake-root");
      root?.classList.remove("bb-dnc-nuke-shake-root");
      document.body.classList.remove("bb-dnc-lock-overflow");
    }
  }, []);

  const cleanupPageEffects = useCallback(() => {
    clearAllTimers();
    stopAllAudio();
    removeShakeClasses();
    setNukeBlastActive(false);
    try {
      if (typeof navigator !== "undefined") navigator.vibrate?.(0);
    } catch {
      // ignore
    }
  }, [clearAllTimers, removeShakeClasses, stopAllAudio]);

  const revokeMissionResult = useCallback(() => {
    if (missionResultUrlRef.current) {
      try {
        URL.revokeObjectURL(missionResultUrlRef.current);
      } catch {
        // ignore revoke errors
      }
      missionResultUrlRef.current = null;
    }
    setMissionResult(null);
  }, []);

  const cancelMissionRecording = useCallback(() => {
    missionSessionRef.current += 1;
    recordingActiveRef.current = false;
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    setIsRecording(false);
    setMissionFinalizing(false);
    setShareNotice(null);
    setCopiedShare(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    missionLogRef.current = [];
    revokeMissionResult();
  }, [revokeMissionResult]);

  const recordMilestone = useCallback((beat: MissionBeatId, label: string) => {
    if (!recordingActiveRef.current) return;
    const atMs = Math.max(0, Math.round(performance.now() - missionStartTsRef.current));
    const entry: MissionLogEntry = { id: beat, label, atMs };
    const next = [...missionLogRef.current, entry];
    missionLogRef.current = next;
    recorderRef.current?.updateBeat(beat, next);
  }, []);

  const triggerExplosion = useCallback(() => {
    if (explodedRef.current) return;
    explodedRef.current = true;
    clearAllTimers();
    stopAudioEl(audioRef.current);
    setAudioProgress(0);

    const skipMotion = isReducedMotionActive(motionMode);
    setReducedSnap(skipMotion);
    setBlastCount((n) => n + 1);
    setStatusNote(null);
    triggerHaptic(skipMotion ? 12 : 40);
    if (!isMuted) {
      playSfx("lego_die", { allowDuringVideo: true });
    }
    emitComboAction("BOOM!");
    unlockZineBadge("do_not_press");
    unlockZineBadge("suspiciously_thoughtful");
    recordMilestone("first_explosion", "First Button Exploded");

    if (skipMotion) {
      recordMilestone("nuke_button", "Unlocked The Nuke Button");
      setStage("aftermath");
      return;
    }

    setStage("exploding");
    if (typeof document !== "undefined") {
      document.getElementById("root")?.classList.add("bb-dnc-shake-root");
      document.body.classList.add("bb-dnc-lock-overflow");
    }
    settleTimerRef.current = window.setTimeout(() => {
      removeShakeClasses();
      recordMilestone("nuke_button", "Unlocked The Nuke Button");
      setStage("aftermath");
      settleTimerRef.current = null;
    }, EXPLOSION_SETTLE_MS);
  }, [clearAllTimers, motionMode, recordMilestone, removeShakeClasses, stopAudioEl]);

  const finishNukeSequence = useCallback(() => {
    if (nukeFinishedRef.current) return;
    nukeFinishedRef.current = true;
    clearAllTimers();
    stopAudioEl(nukeAudioRef.current);
    removeShakeClasses();
    setNukeBlastActive(false);
    setNukeProgress(1);
    setStatusNote(null);
    setStage("nukeAftermath");
  }, [clearAllTimers, removeShakeClasses, stopAudioEl]);

  const finishCallSequence = useCallback(() => {
    if (baddieFinishedRef.current) return;
    baddieFinishedRef.current = true;
    clearAllTimers();
    stopAudioEl(capcutAudioRef.current);
    removeShakeClasses();
    setCallProgress(1);
    setStatusNote(null);
    unlockZineBadge("baddie_bad_boy");
    emitComboAction("BADDIE!");
    setStage("baddieAftermath");

    if (recordingActiveRef.current) {
      recordMilestone("baddie_unlocked", "Unlocked Baddie Bad Boy");
      const sessionToken = missionSessionRef.current;
      const finalLog = [...missionLogRef.current];
      const totalMs = Math.max(0, Math.round(performance.now() - missionStartTsRef.current));
      const activeRecorder = recorderRef.current;
      recorderRef.current = null;
      recordingActiveRef.current = false;
      setIsRecording(false);
      setMissionFinalizing(true);
      setShareNotice(null);

      const finalizePromise = activeRecorder
        ? activeRecorder.finish(finalLog, totalMs)
        : generateMissionRecapPng(
            finalLog,
            totalMs,
            assetsRef.current,
            "Video recorder unavailable on this browser — generated a high-res PNG recap card instead!"
          );

      finalizePromise
        .then((result) => {
          if (unmountedRef.current || missionSessionRef.current !== sessionToken) {
            try {
              URL.revokeObjectURL(result.url);
            } catch {
              // ignore
            }
            return;
          }
          if (missionResultUrlRef.current) {
            try {
              URL.revokeObjectURL(missionResultUrlRef.current);
            } catch {
              // ignore
            }
          }
          missionResultUrlRef.current = result.url;
          setMissionResult(result);
          setMissionFinalizing(false);
        })
        .catch(() => {
          if (unmountedRef.current || missionSessionRef.current !== sessionToken) return;
          setShareNotice("Couldn't package your mission clip, but your badge is saved!");
          setMissionFinalizing(false);
        });
    }
  }, [clearAllTimers, recordMilestone, removeShakeClasses, stopAudioEl]);

  const startCallExplosion = useCallback(() => {
    if (callExplodeStartedRef.current) return;
    callExplodeStartedRef.current = true;
    clearAllTimers();
    stopAudioEl(dexterAudioRef.current);
    setCallProgress(0);
    setStatusNote(null);

    const skipMotion = isReducedMotionActive(motionMode);
    setReducedSnap(skipMotion);
    setStage("callingExploding");
    recordMilestone("china_explosion", "Final Call Explosion");
    safeBuzz([60, 30, 80], skipMotion);
    emitComboAction("BOOM!");

    if (!skipMotion && typeof document !== "undefined") {
      document.getElementById("root")?.classList.add("bb-dnc-nuke-shake-root");
      document.body.classList.add("bb-dnc-lock-overflow");
    }

    const expAudio = capcutAudioRef.current;
    if (expAudio) {
      try {
        expAudio.pause();
        expAudio.currentTime = 0;
        expAudio.muted = isMuted;
        expAudio.volume = 1;
        const durMs =
          expAudio.duration && Number.isFinite(expAudio.duration) && expAudio.duration > 0
            ? (expAudio.duration + 0.45) * 1000
            : CAPCUT_EXPLOSION_FALLBACK_MS;
        callFallbackTimerRef.current = window.setTimeout(() => {
          finishCallSequence();
        }, Math.max(EXPLOSION_SETTLE_MS, durMs));
        const p = expAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (!baddieFinishedRef.current) {
              if (callFallbackTimerRef.current !== null) {
                window.clearTimeout(callFallbackTimerRef.current);
              }
              callFallbackTimerRef.current = window.setTimeout(() => {
                finishCallSequence();
              }, EXPLOSION_SETTLE_MS);
            }
          });
        }
      } catch {
        callFallbackTimerRef.current = window.setTimeout(() => {
          finishCallSequence();
        }, EXPLOSION_SETTLE_MS);
      }
    } else {
      callFallbackTimerRef.current = window.setTimeout(() => {
        finishCallSequence();
      }, EXPLOSION_SETTLE_MS);
    }
  }, [clearAllTimers, finishCallSequence, isMuted, motionMode, recordMilestone, stopAudioEl]);

  const startDexterClip = useCallback(() => {
    if (dexterStartedRef.current) return;
    dexterStartedRef.current = true;
    clearAllTimers();
    stopAudioEl(ringAudioRef.current);
    try {
      if (typeof navigator !== "undefined") navigator.vibrate?.(0);
    } catch {
      // ignore
    }
    setCallProgress(0);
    setStatusNote(null);
    setStage("callingDexter");
    recordMilestone("china_dexter", "Hello Dexter Morgan!");

    const dexterAudio = dexterAudioRef.current;
    if (dexterAudio) {
      try {
        dexterAudio.pause();
        dexterAudio.currentTime = 0;
        dexterAudio.muted = isMuted;
        dexterAudio.volume = 1;
        const durMs =
          dexterAudio.duration && Number.isFinite(dexterAudio.duration) && dexterAudio.duration > 0
            ? (dexterAudio.duration + 0.45) * 1000
            : DEXTER_FALLBACK_MS;
        callFallbackTimerRef.current = window.setTimeout(() => {
          startCallExplosion();
        }, durMs);
        const p = dexterAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (!callExplodeStartedRef.current) {
              if (callFallbackTimerRef.current !== null) {
                window.clearTimeout(callFallbackTimerRef.current);
              }
              callFallbackTimerRef.current = window.setTimeout(() => {
                startCallExplosion();
              }, BLOCKED_CLIP_FALLBACK_MS);
            }
          });
        }
      } catch {
        callFallbackTimerRef.current = window.setTimeout(() => {
          startCallExplosion();
        }, BLOCKED_CLIP_FALLBACK_MS);
      }
    } else {
      callFallbackTimerRef.current = window.setTimeout(() => {
        startCallExplosion();
      }, BLOCKED_CLIP_FALLBACK_MS);
    }
  }, [clearAllTimers, isMuted, recordMilestone, startCallExplosion, stopAudioEl]);

  // First button audio element listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => triggerExplosion();
    const handleTimeUpdate = () => {
      if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
        setAudioProgress(Math.min(100, (audio.currentTime / audio.duration) * 100));
      }
    };
    const handleLoadedMetadata = () => {
      if (
        stage === "playing" &&
        !explodedRef.current &&
        audio.duration &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
        const remainingMs = Math.max(800, (audio.duration - audio.currentTime + 0.5) * 1000);
        fallbackTimerRef.current = window.setTimeout(triggerExplosion, remainingMs);
      }
    };
    const handleError = () => {
      if (stage === "playing" && !explodedRef.current) {
        setStatusNote("Audio hiccuped, so the explosion went off anyway!");
        if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = window.setTimeout(triggerExplosion, 900);
      }
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("error", handleError);
    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("error", handleError);
    };
  }, [stage, triggerExplosion]);

  // Nuke audio element listeners
  useEffect(() => {
    const nukeAudio = nukeAudioRef.current;
    if (!nukeAudio) return;

    const handleNukeEnded = () => finishNukeSequence();
    const handleNukeTimeUpdate = () => {
      if (
        stage === "nuking" &&
        nukeAudio.duration &&
        Number.isFinite(nukeAudio.duration) &&
        nukeAudio.duration > 0
      ) {
        setNukeProgress(Math.min(1, nukeAudio.currentTime / nukeAudio.duration));
      }
    };
    const handleNukeLoadedMetadata = () => {
      if (
        stage === "nuking" &&
        !nukeFinishedRef.current &&
        nukeAudio.duration &&
        Number.isFinite(nukeAudio.duration) &&
        nukeAudio.duration > 0
      ) {
        nukeDurationMsRef.current = nukeAudio.duration * 1000;
        if (nukeFallbackTimerRef.current !== null) window.clearTimeout(nukeFallbackTimerRef.current);
        const remainingMs = Math.max(1000, (nukeAudio.duration - nukeAudio.currentTime + 0.6) * 1000);
        nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, remainingMs);
      }
    };
    const handleNukeError = () => {
      if (stage === "nuking" && !nukeFinishedRef.current) {
        setStatusNote("Nuke audio hiccuped, running visual flashbang anyway!");
        nukeDurationMsRef.current = NUKE_BLOCKED_FALLBACK_MS;
        nukeStartTsRef.current = performance.now();
        if (nukeFallbackTimerRef.current !== null) window.clearTimeout(nukeFallbackTimerRef.current);
        nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, NUKE_BLOCKED_FALLBACK_MS);
      }
    };

    nukeAudio.addEventListener("ended", handleNukeEnded);
    nukeAudio.addEventListener("timeupdate", handleNukeTimeUpdate);
    nukeAudio.addEventListener("loadedmetadata", handleNukeLoadedMetadata);
    nukeAudio.addEventListener("error", handleNukeError);
    return () => {
      nukeAudio.removeEventListener("ended", handleNukeEnded);
      nukeAudio.removeEventListener("timeupdate", handleNukeTimeUpdate);
      nukeAudio.removeEventListener("loadedmetadata", handleNukeLoadedMetadata);
      nukeAudio.removeEventListener("error", handleNukeError);
    };
  }, [finishNukeSequence, stage]);

  // Call Clip 1 (Your phone linging) listeners
  useEffect(() => {
    const ring = ringAudioRef.current;
    if (!ring) return;

    const onEnded = () => startDexterClip();
    const onTime = () => {
      if (stage === "callingRinging" && ring.duration && Number.isFinite(ring.duration) && ring.duration > 0) {
        setCallProgress(Math.min(100, (ring.currentTime / ring.duration) * 100));
      }
    };
    const onMeta = () => {
      if (
        stage === "callingRinging" &&
        !dexterStartedRef.current &&
        ring.duration &&
        Number.isFinite(ring.duration) &&
        ring.duration > 0
      ) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        const remainingMs = Math.max(800, (ring.duration - ring.currentTime + 0.5) * 1000);
        callFallbackTimerRef.current = window.setTimeout(startDexterClip, remainingMs);
      }
    };
    const onError = () => {
      if (stage === "callingRinging" && !dexterStartedRef.current) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        callFallbackTimerRef.current = window.setTimeout(startDexterClip, 1000);
      }
    };

    ring.addEventListener("ended", onEnded);
    ring.addEventListener("timeupdate", onTime);
    ring.addEventListener("loadedmetadata", onMeta);
    ring.addEventListener("error", onError);
    return () => {
      ring.removeEventListener("ended", onEnded);
      ring.removeEventListener("timeupdate", onTime);
      ring.removeEventListener("loadedmetadata", onMeta);
      ring.removeEventListener("error", onError);
    };
  }, [stage, startDexterClip]);

  // Call Clip 2 (Hello Dexter Morgan) listeners
  useEffect(() => {
    const dexter = dexterAudioRef.current;
    if (!dexter) return;

    const onEnded = () => startCallExplosion();
    const onTime = () => {
      if (stage === "callingDexter" && dexter.duration && Number.isFinite(dexter.duration) && dexter.duration > 0) {
        setCallProgress(Math.min(100, (dexter.currentTime / dexter.duration) * 100));
      }
    };
    const onMeta = () => {
      if (
        stage === "callingDexter" &&
        !callExplodeStartedRef.current &&
        dexter.duration &&
        Number.isFinite(dexter.duration) &&
        dexter.duration > 0
      ) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        const remainingMs = Math.max(800, (dexter.duration - dexter.currentTime + 0.5) * 1000);
        callFallbackTimerRef.current = window.setTimeout(startCallExplosion, remainingMs);
      }
    };
    const onError = () => {
      if (stage === "callingDexter" && !callExplodeStartedRef.current) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        callFallbackTimerRef.current = window.setTimeout(startCallExplosion, 900);
      }
    };

    dexter.addEventListener("ended", onEnded);
    dexter.addEventListener("timeupdate", onTime);
    dexter.addEventListener("loadedmetadata", onMeta);
    dexter.addEventListener("error", onError);
    return () => {
      dexter.removeEventListener("ended", onEnded);
      dexter.removeEventListener("timeupdate", onTime);
      dexter.removeEventListener("loadedmetadata", onMeta);
      dexter.removeEventListener("error", onError);
    };
  }, [stage, startCallExplosion]);

  // Call Clip 3 (Capcut Explosion) listeners
  useEffect(() => {
    const exp = capcutAudioRef.current;
    if (!exp) return;

    const onEnded = () => finishCallSequence();
    const onTime = () => {
      if (stage === "callingExploding" && exp.duration && Number.isFinite(exp.duration) && exp.duration > 0) {
        setCallProgress(Math.min(100, (exp.currentTime / exp.duration) * 100));
      }
    };
    const onMeta = () => {
      if (
        stage === "callingExploding" &&
        !baddieFinishedRef.current &&
        exp.duration &&
        Number.isFinite(exp.duration) &&
        exp.duration > 0
      ) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        const remainingMs = Math.max(900, (exp.duration - exp.currentTime + 0.45) * 1000);
        callFallbackTimerRef.current = window.setTimeout(finishCallSequence, remainingMs);
      }
    };
    const onError = () => {
      if (stage === "callingExploding" && !baddieFinishedRef.current) {
        if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
        callFallbackTimerRef.current = window.setTimeout(finishCallSequence, EXPLOSION_SETTLE_MS);
      }
    };

    exp.addEventListener("ended", onEnded);
    exp.addEventListener("timeupdate", onTime);
    exp.addEventListener("loadedmetadata", onMeta);
    exp.addEventListener("error", onError);
    return () => {
      exp.removeEventListener("ended", onEnded);
      exp.removeEventListener("timeupdate", onTime);
      exp.removeEventListener("loadedmetadata", onMeta);
      exp.removeEventListener("error", onError);
    };
  }, [stage, finishCallSequence]);

  // Smooth rAF progress loop for flashbang fading synced to nuke audio playback
  useEffect(() => {
    if (stage !== "nuking") return;
    let cancelled = false;

    const tick = () => {
      if (cancelled || nukeFinishedRef.current) return;
      const nukeAudio = nukeAudioRef.current;
      if (
        nukeAudio &&
        !nukeAudio.paused &&
        nukeAudio.duration &&
        Number.isFinite(nukeAudio.duration) &&
        nukeAudio.duration > 0
      ) {
        setNukeProgress(Math.min(1, nukeAudio.currentTime / nukeAudio.duration));
      } else {
        const elapsed = performance.now() - nukeStartTsRef.current;
        const dur = Math.max(1000, nukeDurationMsRef.current);
        setNukeProgress(Math.min(1, elapsed / dur));
      }
      nukeRafRef.current = window.requestAnimationFrame(tick);
    };

    nukeRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (nukeRafRef.current !== null) {
        window.cancelAnimationFrame(nukeRafRef.current);
        nukeRafRef.current = null;
      }
    };
  }, [stage]);

  // Keep mute state synced across all 5 audio elements
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = isMuted;
    if (nukeAudioRef.current) nukeAudioRef.current.muted = isMuted;
    if (ringAudioRef.current) ringAudioRef.current.muted = isMuted;
    if (dexterAudioRef.current) dexterAudioRef.current.muted = isMuted;
    if (capcutAudioRef.current) capcutAudioRef.current.muted = isMuted;
  }, [isMuted]);

  // Preload avatar & sticker assets once for crisp canvas replay & recap PNG rendering
  useEffect(() => {
    unmountedRef.current = false;
    loadMissionAssets(CHINA_CALL_AVATAR_SRC, THINKING_STICKER_SRC)
      .then((assets) => {
        if (unmountedRef.current) return;
        assetsRef.current = assets;
        recorderRef.current?.setAssets(assets);
      })
      .catch(() => {
        // graceful fallback inside canvas renderer
      });

    return () => {
      unmountedRef.current = true;
      cancelMissionRecording();
      cleanupPageEffects();
    };
  }, [cancelMissionRecording, cleanupPageEffects]);

  const handleFirstClick = () => {
    triggerHaptic(10);
    setStatusNote(null);

    if (recordEnabled) {
      cancelMissionRecording();
      missionStartTsRef.current = performance.now();
      const initialLog: MissionLogEntry[] = [
        { id: "start", label: "Opened Forbidden Button", atMs: 0 },
        { id: "warning1", label: "Ignored Warning #1", atMs: 0 },
      ];
      missionLogRef.current = initialLog;
      recordingActiveRef.current = true;
      setIsRecording(true);
      try {
        const rec = new MissionCanvasRecorder(
          assetsRef.current,
          isReducedMotionActive(motionMode)
        );
        rec.start("warning1", initialLog);
        recorderRef.current = rec;
      } catch {
        recorderRef.current = null;
      }
    }

    if (!isMuted) {
      playSfx("finger_snap", { allowDuringVideo: true });
    }
    setStage("warning1");
  };

  const handleBackOut = () => {
    triggerHaptic(8);
    cleanupPageEffects();
    cancelMissionRecording();
    explodedRef.current = false;
    setStatusNote("Smart move. That button stays safely untouched... for now.");
    setStage("idle");
  };

  const handleSecondClick = () => {
    triggerHaptic(16);
    setStatusNote(null);
    if (!isMuted) {
      playSfx("finger_snap", { allowDuringVideo: true });
    }
    recordMilestone("warning2", "Ignored Warning #2 (Final)");
    setStage("warning2");
  };

  const handleFinalClick = () => {
    triggerHaptic(22);
    clearAllTimers();
    stopAllAudio();
    explodedRef.current = false;
    setAudioProgress(0);
    setStatusNote(null);
    setStage("playing");
    recordMilestone("first_playing", "Triggered First Button SFX");

    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = isMuted;
        audio.volume = 1;
        const playPromise = audio.play();
        const durationMs =
          audio.duration && Number.isFinite(audio.duration) && audio.duration > 0
            ? (audio.duration + 0.5) * 1000
            : FALLBACK_EXPLOSION_MS;
        fallbackTimerRef.current = window.setTimeout(triggerExplosion, durationMs);
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            setStatusNote("Browser blocked audio playback—brace for impact anyway!");
            if (!explodedRef.current) {
              if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
              fallbackTimerRef.current = window.setTimeout(triggerExplosion, 1800);
            }
          });
        }
      } catch {
        setStatusNote("Couldn't start audio—brace for impact anyway!");
        fallbackTimerRef.current = window.setTimeout(triggerExplosion, 1800);
      }
    } else {
      fallbackTimerRef.current = window.setTimeout(triggerExplosion, 1800);
    }
  };

  const handleNukeClick = () => {
    clearAllTimers();
    stopAllAudio();
    removeShakeClasses();
    nukeFinishedRef.current = false;

    const skipMotion = isReducedMotionActive(motionMode);
    setReducedSnap(skipMotion);
    setNukeCount((n) => n + 1);
    setNukeProgress(0);
    setStatusNote(null);
    setStage("nuking");
    recordMilestone("nuke_flashbang", "Nuke Button + Flashbang");
    nukeStartTsRef.current = performance.now();

    triggerHaptic(skipMotion ? 16 : 60);
    emitComboAction("NUKE!");
    unlockZineBadge("do_not_press");
    unlockZineBadge("suspiciously_thoughtful");

    if (!skipMotion) {
      setNukeBlastActive(true);
      if (typeof document !== "undefined") {
        document.getElementById("root")?.classList.add("bb-dnc-nuke-shake-root");
        document.body.classList.add("bb-dnc-lock-overflow");
      }
      nukeBlastTimerRef.current = window.setTimeout(() => {
        removeShakeClasses();
        setNukeBlastActive(false);
        nukeBlastTimerRef.current = null;
      }, NUKE_BLAST_MS);
    } else {
      setNukeBlastActive(false);
    }

    const nukeAudio = nukeAudioRef.current;
    if (nukeAudio) {
      try {
        nukeAudio.pause();
        nukeAudio.currentTime = 0;
        nukeAudio.muted = isMuted;
        nukeAudio.volume = 1;
        const durationMs =
          nukeAudio.duration && Number.isFinite(nukeAudio.duration) && nukeAudio.duration > 0
            ? nukeAudio.duration * 1000
            : NUKE_FALLBACK_MS;
        nukeDurationMsRef.current = durationMs;
        nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, durationMs + 600);
        const playPromise = nukeAudio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            setStatusNote("Browser blocked Nuke audio—clearing flashbang shortly!");
            nukeDurationMsRef.current = NUKE_BLOCKED_FALLBACK_MS;
            nukeStartTsRef.current = performance.now();
            if (!nukeFinishedRef.current) {
              if (nukeFallbackTimerRef.current !== null) window.clearTimeout(nukeFallbackTimerRef.current);
              nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, NUKE_BLOCKED_FALLBACK_MS);
            }
          });
        }
      } catch {
        nukeDurationMsRef.current = NUKE_BLOCKED_FALLBACK_MS;
        nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, NUKE_BLOCKED_FALLBACK_MS);
      }
    } else {
      nukeDurationMsRef.current = NUKE_BLOCKED_FALLBACK_MS;
      nukeFallbackTimerRef.current = window.setTimeout(finishNukeSequence, NUKE_BLOCKED_FALLBACK_MS);
    }
  };

  const handleCallChinaClick = () => {
    clearAllTimers();
    stopAllAudio();
    removeShakeClasses();
    dexterStartedRef.current = false;
    callExplodeStartedRef.current = false;
    baddieFinishedRef.current = false;

    const skipMotion = isReducedMotionActive(motionMode);
    setReducedSnap(skipMotion);
    setCallCount((n) => n + 1);
    setCallProgress(0);
    setStatusNote(null);
    setStage("callingRinging");
    recordMilestone("china_ringing", "Called China (Phone Linging)");

    // Start gentle phone vibrate pulses while "Your phone linging" plays (motion enabled only)
    safeBuzz([40, 30, 40], skipMotion);
    if (!skipMotion) {
      vibrateIntervalRef.current = window.setInterval(() => {
        safeBuzz([40, 30, 40], false);
      }, 1500);
    }

    const ringAudio = ringAudioRef.current;
    if (ringAudio) {
      try {
        ringAudio.pause();
        ringAudio.currentTime = 0;
        ringAudio.muted = isMuted;
        ringAudio.volume = 1;
        const durMs =
          ringAudio.duration && Number.isFinite(ringAudio.duration) && ringAudio.duration > 0
            ? (ringAudio.duration + 0.5) * 1000
            : RING_FALLBACK_MS;
        callFallbackTimerRef.current = window.setTimeout(startDexterClip, durMs);
        const p = ringAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            setStatusNote("Browser blocked ringtone audio—continuing call sequence!");
            if (!dexterStartedRef.current) {
              if (callFallbackTimerRef.current !== null) window.clearTimeout(callFallbackTimerRef.current);
              callFallbackTimerRef.current = window.setTimeout(startDexterClip, BLOCKED_CLIP_FALLBACK_MS);
            }
          });
        }
      } catch {
        callFallbackTimerRef.current = window.setTimeout(startDexterClip, BLOCKED_CLIP_FALLBACK_MS);
      }
    } else {
      callFallbackTimerRef.current = window.setTimeout(startDexterClip, BLOCKED_CLIP_FALLBACK_MS);
    }
  };

  const handleStopAndCancel = () => {
    triggerHaptic(12);
    cleanupPageEffects();
    cancelMissionRecording();
    explodedRef.current = false;
    setStatusNote("Crisis averted! SFX stopped and the explosion has been cancelled.");
    setStage("idle");
  };

  const handleStopNukeFlashbang = () => {
    triggerHaptic(10);
    cleanupPageEffects();
    nukeFinishedRef.current = true;
    setNukeProgress(1);
    setStatusNote("Flashbang cleared & SFX stopped. Your retinas thank you.");
    setStage("nukeAftermath");
  };

  const handleStopCallAudio = () => {
    triggerHaptic(10);
    cleanupPageEffects();
    dexterStartedRef.current = true;
    callExplodeStartedRef.current = true;
    baddieFinishedRef.current = true;
    setStatusNote("Call hung up & audio stopped. You barely dodged that.");
    setStage("nukeAftermath");
  };

  const handleResetAll = () => {
    triggerHaptic(10);
    cleanupPageEffects();
    cancelMissionRecording();
    explodedRef.current = false;
    nukeFinishedRef.current = false;
    dexterStartedRef.current = false;
    callExplodeStartedRef.current = false;
    baddieFinishedRef.current = false;
    setStatusNote(null);
    setReducedSnap(false);
    setStage("idle");
  };

  const getMissionShareUrl = () =>
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}#/do-not-click`
      : "#/do-not-click";

  const copySharePayload = async () => {
    const payload = `${MISSION_SHARE_TEXT} ${getMissionShareUrl()}`;
    let ok = false;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(payload);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok && typeof document !== "undefined") {
      try {
        const ta = document.createElement("textarea");
        ta.value = payload;
        ta.setAttribute("readonly", "true");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedShare(true);
      setShareNotice(null);
      emitZineToast("Copied! Go traumatize your group chat.", "yellow");
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedShare(false);
        copyTimerRef.current = null;
      }, 2500);
    } else {
      setShareNotice("Couldn't access clipboard—long-press the caption below to copy it manually.");
    }
  };

  const handleShareMission = async () => {
    triggerHaptic(12);
    if (
      missionResult &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        const file = new File([missionResult.blob], missionResult.filename, {
          type: missionResult.mimeType,
        });
        const canShareFiles =
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            files: [file],
            title: "BananaBot 1.7 · Baddie Mission",
            text: MISSION_SHARE_TEXT,
          });
          setShareNotice(null);
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        // fall through to copy caption + link
      }
    }
    await copySharePayload();
  };

  const isAftermath = stage === "aftermath";
  const isExploding = stage === "exploding";
  const isNuking = stage === "nuking";
  const isNukeAftermath = stage === "nukeAftermath";
  const isCallingRinging = stage === "callingRinging";
  const isCallingDexter = stage === "callingDexter";
  const isCallingExploding = stage === "callingExploding";
  const isCallingActive = isCallingRinging || isCallingDexter || isCallingExploding;
  const isBaddieAftermath = stage === "baddieAftermath";
  const isDarkCard =
    isAftermath || isNuking || isNukeAftermath || isCallingDexter || isCallingExploding || isBaddieAftermath;
  const flashOpacity = isNuking ? computeFlashOpacity(nukeProgress, reducedSnap) : 0;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12 min-w-0 overflow-x-clip">
      {/* Persistent audio elements controlled directly via refs */}
      <audio ref={audioRef} src={DO_NOT_CLICK_SFX_SRC} preload="none" />
      <audio ref={nukeAudioRef} src={NUKE_FLASHBANG_SFX_SRC} preload="none" />
      <audio ref={ringAudioRef} src={PHONE_LINGING_SFX_SRC} preload="none" />
      <audio ref={dexterAudioRef} src={DEXTER_MORGAN_SFX_SRC} preload="none" />
      <audio ref={capcutAudioRef} src={CAPCUT_EXPLOSION_SFX_SRC} preload="none" />

      {/* Header bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            cancelMissionRecording();
            cleanupPageEffects();
            onNavigate("home");
          }}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.97]"
          style={{
            backgroundColor: "#FFFBF2",
            color: "#242321",
            border: "2px solid #242321",
            boxShadow: "2px 2px 0 #242321",
          }}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {isRecording && stage !== "baddieAftermath" && (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-widest"
              style={{
                backgroundColor: "#242321",
                color: "#FFFBF2",
                border: "2px solid #C84B2A",
              }}
              aria-live="polite"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: "#C84B2A" }}
                aria-hidden="true"
              />
              <span>REC</span>
            </span>
          )}
          <span
            className="font-mono-code text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--bb-gold)" }}
          >
            Issue 1.7 · Forbidden Exhibit
            {blastCount > 0 ? ` · ${blastCount} blown` : ""}
            {nukeCount > 0 ? ` · ${nukeCount} nuked` : ""}
            {callCount > 0 ? ` · ${callCount} called` : ""}
          </span>
        </div>
      </div>

      {/* Main Zine Stage */}
      <section
        className={`relative rounded-md p-6 sm:p-10 transition-transform duration-300 ${
          isAftermath && !reducedSnap ? "bb-dnc-scorched-card" : ""
        }`}
        style={{
          backgroundColor: isDarkCard ? "#242321" : "#FFFBF2",
          color: isDarkCard ? "#FFFBF2" : "#242321",
          border: `3px solid ${isDarkCard ? "#F5CE42" : "#242321"}`,
          boxShadow: isDarkCard ? "8px 8px 0 #856B4F" : "8px 8px 0 #F5CE42",
        }}
      >
        <div
          className="masking-tape absolute -top-3.5 left-8 w-24 h-6 -rotate-3 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="masking-tape absolute -top-3 right-10 w-20 h-6 rotate-6 pointer-events-none"
          aria-hidden="true"
        />

        {/* Stamps */}
        {isAftermath && (
          <div
            className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest -rotate-2"
            style={{
              backgroundColor: "#C84B2A",
              color: "#FFFBF2",
              border: "2px solid #F5CE42",
            }}
          >
            <Bomb size={15} aria-hidden="true" />
            <span>BLOWN UP</span>
          </div>
        )}

        {isNukeAftermath && (
          <div
            className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest rotate-1"
            style={{
              backgroundColor: "#F5CE42",
              color: "#242321",
              border: "2px solid #FFFBF2",
            }}
          >
            <Eye size={15} aria-hidden="true" />
            <span>FLASHBANG RECOVERY</span>
          </div>
        )}

        {isBaddieAftermath && (
          <div
            className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest -rotate-1"
            style={{
              backgroundColor: "#C84B2A",
              color: "#FFFBF2",
              border: "2px solid #F5CE42",
            }}
          >
            <Award size={15} aria-hidden="true" />
            <span>BADGE UNLOCKED</span>
          </div>
        )}

        <div className="space-y-4">
          <h1
            className="font-display text-3xl sm:text-5xl font-black tracking-tight leading-[1.05] text-balance"
            style={{ color: isDarkCard ? "#F5CE42" : "#242321" }}
          >
            {isBaddieAftermath
              ? "Certified Baddie Bad Boy."
              : isCallingExploding
              ? "KABOOM!!"
              : isCallingDexter
              ? "HOLD ON... DEXTER MORGAN?!"
              : isCallingRinging
              ? "YOUR PHONE LINGING"
              : isNukeAftermath
              ? "FLASHBANG RECOVERY: Eyes mostly functional. Zine still standing."
              : isAftermath
              ? "Okay, you literally blew up the page."
              : isNuking
              ? "GAH DAYUM!!"
              : "Do Not Click This Button"}
          </h1>
          <p
            className="text-sm sm:text-base leading-relaxed max-w-xl"
            style={{ color: isDarkCard ? "#F4EBDD" : "#554635" }}
          >
            {isBaddieAftermath
              ? "You pressed the forbidden button, triggered the nuke flashbang, AND answered a mysterious call from China. Legendary chaos."
              : isCallingExploding
              ? "The call went straight to detonation."
              : isCallingDexter
              ? "Wait a second... why does he sound like that?!"
              : isCallingRinging
              ? "Big boy, come pick up your phone!"
              : isNukeAftermath
              ? "You survived the Nuke Button AND the flashbang ringing. Honestly impressive. BananaBot 1.7 refuses to die."
              : isAftermath
              ? "Told you twice. Somehow your chats, memes, snippets, and the orphanage are all completely intact—only this one zine card got toasted."
              : isNuking
              ? "Screen blinded. Audio ringing. Hang tight until the flashbang wears off or hit Stop below."
              : "We put this button on its own page so nobody accidentally hits it while scrolling memes. Walk away. Pretend you never saw it."}
          </p>
        </div>

        {/* Status notice */}
        {statusNote && (stage === "idle" || isNukeAftermath || isCallingActive) && (
          <div
            role="status"
            className="mt-5 px-4 py-3 rounded border-2 border-[#242321] text-sm font-bold"
            style={{ backgroundColor: "#FFF3B0", color: "#242321" }}
          >
            {statusNote}
          </div>
        )}

        {/* STAGE: IDLE */}
        {stage === "idle" && (
          <div
            className="mt-8 sm:mt-10 py-8 sm:py-10 px-4 sm:px-8 rounded-md flex flex-col items-center justify-center gap-6 bb-dnc-hazard-strip"
            style={{
              backgroundColor: "#F4EBDD",
              border: "2.5px dashed #856B4F",
            }}
          >
            <button
              type="button"
              onClick={handleFirstClick}
              className="w-full sm:w-auto min-h-[84px] sm:min-h-[100px] px-8 sm:px-12 py-5 rounded-md font-display text-2xl sm:text-3xl font-black uppercase tracking-wide cursor-pointer transition-transform hover:-translate-y-1 active:translate-y-0.5 active:scale-[0.98] bb-yellow-hover-glow"
              style={{
                backgroundColor: "#C84B2A",
                color: "#FFFBF2",
                border: "3.5px solid #242321",
                boxShadow: "0 7px 0 #242321",
              }}
            >
              DO NOT CLICK THIS
            </button>
            <p className="text-xs font-mono-code font-bold text-center text-[#856B4F]">
              Turn sound up if you&apos;re feeling brave.
            </p>

            {/* Opt-in client-side Mission Recorder toggle */}
            <label
              className="w-full max-w-md flex items-center justify-between gap-3 px-4 py-3 rounded-md cursor-pointer select-none min-h-[52px]"
              style={{
                backgroundColor: recordEnabled ? "#FFF3B0" : "#FFFBF2",
                color: "#242321",
                border: `2px solid ${recordEnabled ? "#242321" : "#856B4F"}`,
                boxShadow: recordEnabled ? "3px 3px 0 #242321" : "none",
              }}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Video
                  size={18}
                  className="shrink-0 mt-0.5"
                  style={{ color: recordEnabled ? "#C84B2A" : "#856B4F" }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <span className="block text-sm font-black leading-tight">
                    Record Mission
                  </span>
                  <span className="block text-[11px] font-medium text-[#554635] leading-snug">
                    Records a shareable clip of your run
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={recordEnabled}
                onChange={(e) => {
                  triggerHaptic(8);
                  setRecordEnabled(e.target.checked);
                }}
                className="w-5 h-5 accent-[#C84B2A] shrink-0 cursor-pointer"
                aria-label="Record Mission"
              />
            </label>
          </div>
        )}

        {/* STAGE: WARNING #1 */}
        {stage === "warning1" && (
          <div
            role="alertdialog"
            aria-labelledby="dnc-warn1-title"
            className="mt-8 p-5 sm:p-7 rounded-md space-y-5 bb-panel-enter"
            style={{
              backgroundColor: "#FFF3B0",
              color: "#242321",
              border: "3px solid #242321",
              boxShadow: "5px 5px 0 #242321",
            }}
          >
            <div className="flex items-start gap-4">
              <ThinkingSticker size={64} bob tilt="left" className="shrink-0" />
              <div className="space-y-1.5 min-w-0">
                <p className="inline-flex items-center gap-1.5 font-mono-code text-xs font-black uppercase tracking-wider text-[#856B4F]">
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>Warning 1 of 2</span>
                </p>
                <h2 id="dnc-warn1-title" className="font-display text-2xl font-black leading-tight">
                  Hold on—why are you touching buttons that literally say DO NOT CLICK?
                </h2>
                <p className="text-sm text-[#4f3f2c]">
                  Seriously, nothing helpful is hiding behind this button. Turn back now and keep your screen un-exploded.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleBackOut}
                className="flex-1 min-h-[48px] px-5 py-3 rounded font-extrabold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#FFFBF2",
                  color: "#242321",
                  border: "2.5px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                My bad, stepping away
              </button>
              <button
                type="button"
                onClick={handleSecondClick}
                className="flex-1 min-h-[48px] px-5 py-3 rounded font-extrabold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2.5px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                Press it anyway
              </button>
            </div>
          </div>
        )}

        {/* STAGE: WARNING #2 */}
        {stage === "warning2" && (
          <div
            role="alertdialog"
            aria-labelledby="dnc-warn2-title"
            className="mt-8 p-5 sm:p-7 rounded-md space-y-5 bb-panel-enter"
            style={{
              backgroundColor: "#FCE8E3",
              color: "#242321",
              border: "3.5px solid #C84B2A",
              boxShadow: "6px 6px 0 #242321",
            }}
          >
            <div className="flex items-start gap-4">
              <ThinkingSticker size={72} bob tilt="right" className="shrink-0" />
              <div className="space-y-2 min-w-0">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest -rotate-1"
                  style={{
                    backgroundColor: "#C84B2A",
                    color: "#FFFBF2",
                    border: "2px solid #242321",
                  }}
                >
                  <AlertOctagon size={14} aria-hidden="true" />
                  <span>FINAL WARNING</span>
                </span>
                <h2 id="dnc-warn2-title" className="font-display text-2xl sm:text-3xl font-black leading-tight text-[#7A271A]">
                  FINAL WARNING BRO. Next click is on your head.
                </h2>
                <p className="text-sm font-medium text-[#5a2216]">
                  Audio will blast immediately and things are going to get dramatically wrecked when it finishes. Last chance to be a normal person.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleBackOut}
                className="flex-1 min-h-[48px] px-5 py-3 rounded font-extrabold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#FFFBF2",
                  color: "#242321",
                  border: "2.5px solid #242321",
                  boxShadow: "3px 3px 0 #242321",
                }}
              >
                Okay okay, I&apos;m out
              </button>
              <button
                type="button"
                onClick={handleFinalClick}
                className="flex-1 min-h-[48px] px-5 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                style={{
                  backgroundColor: "#C84B2A",
                  color: "#FFFBF2",
                  border: "3px solid #242321",
                  boxShadow: "4px 4px 0 #242321",
                }}
              >
                Yeah, do it
              </button>
            </div>
          </div>
        )}

        {/* STAGE: PLAYING FIRST SFX / EXPLODING */}
        {(stage === "playing" || isExploding) && (
          <div
            role="status"
            aria-live="assertive"
            className={`mt-8 p-6 sm:p-8 rounded-md space-y-5 ${
              stage === "playing" && !reduced ? "bb-dnc-rumble" : ""
            }`}
            style={{
              backgroundColor: "#242321",
              color: "#FFFBF2",
              border: "3px solid #F5CE42",
              boxShadow: "6px 6px 0 #C84B2A",
            }}
          >
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <ThinkingSticker size={68} bob tilt="left" className="shrink-0 bb-sticker-on-dark" />
              <div className="space-y-1 min-w-0 flex-1">
                <p className="inline-flex items-center gap-1.5 font-mono-code text-xs font-black uppercase tracking-widest text-[#F5CE42]">
                  <ShieldAlert size={14} aria-hidden="true" />
                  <span>{isExploding ? "Detonating!" : "Too late now..."}</span>
                </p>
                <p className="font-display text-xl sm:text-2xl font-black leading-snug">
                  {isExploding
                    ? "KABOOM!"
                    : "Brace yourself. Explosion triggers the instant the audio ends."}
                </p>
                {statusNote && (
                  <p className="text-xs font-mono-code text-[#FFF3B0]">{statusNote}</p>
                )}
              </div>
            </div>

            <div
              className="w-full h-3 rounded-sm overflow-hidden"
              style={{ backgroundColor: "#3a3733", border: "1.5px solid #F5CE42" }}
              aria-hidden="true"
            >
              <div
                className="h-full transition-[width] duration-150 ease-linear"
                style={{
                  width: `${isExploding ? 100 : Math.max(4, audioProgress)}%`,
                  backgroundColor: "#F5CE42",
                }}
              />
            </div>

            {stage === "playing" && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded font-extrabold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                  style={{
                    backgroundColor: "#F4EBDD",
                    color: "#242321",
                    border: "2.5px solid #242321",
                  }}
                >
                  {isMuted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                  <span>{isMuted ? "Unmute SFX" : "Mute SFX"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopAndCancel}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
                  style={{
                    backgroundColor: "#F5CE42",
                    color: "#242321",
                    border: "2.5px solid #242321",
                  }}
                >
                  <Square size={15} fill="currentColor" aria-hidden="true" />
                  <span>Stop SFX &amp; Cancel</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE: FIRST AFTERMATH + THE NUKE BUTTON */}
        {isAftermath && (
          <div className="mt-8 space-y-6 bb-panel-enter">
            <div
              className="p-5 sm:p-6 rounded-md flex flex-col sm:flex-row items-center gap-5"
              style={{
                backgroundColor: "#33302c",
                border: "2.5px dashed #F5CE42",
              }}
            >
              <ThinkingSticker size={72} tilt="right" className="shrink-0 bb-sticker-on-dark" />
              <div className="space-y-1.5 text-center sm:text-left min-w-0">
                <p className="font-mono-code text-xs font-black uppercase tracking-widest text-[#F5CE42]">
                  Damage Report
                </p>
                <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#FFFBF2]">
                  Casualties: 1 proud button, 0 actual orphanages, 100% of your dignity. Wait... what just crawled out of the rubble?
                </p>
              </div>
            </div>

            <div
              className="rounded-md p-6 sm:p-8 space-y-5 bb-dnc-nuke-hazard"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "3.5px solid #242321",
                boxShadow: "6px 6px 0 #C84B2A",
              }}
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1.5 text-center sm:text-left min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-widest"
                    style={{ backgroundColor: "#242321", color: "#F5CE42" }}
                  >
                    <Radiation size={14} aria-hidden="true" />
                    <span>Maximum Chaos Unlocked</span>
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                    Oh no... The Nuke Button.
                  </h2>
                  <p className="text-sm font-semibold text-[#3f321e]">
                    You survived the first blast. This one comes with a full-screen flashbang during the sound effect. Seriously, shield your eyes.
                  </p>
                </div>
                <ThinkingSticker size={76} bob tilt="left" className="shrink-0" />
              </div>

              <button
                type="button"
                onClick={handleNukeClick}
                className="w-full min-h-[72px] sm:min-h-[82px] px-6 py-4 rounded-md font-display text-2xl sm:text-3xl font-black uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-1 active:translate-y-0.5 active:scale-[0.98] inline-flex items-center justify-center gap-3"
                style={{
                  backgroundColor: "#242321",
                  color: "#F5CE42",
                  border: "3.5px solid #242321",
                  boxShadow: "0 7px 0 #C84B2A",
                }}
              >
                <Radiation size={26} aria-hidden="true" />
                <span>The Nuke Button</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                style={{
                  backgroundColor: "#FFFBF2",
                  color: "#242321",
                  border: "2.5px solid #242321",
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Rebuild / Reset Button</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("deck")}
                className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded font-bold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#F4EBDD",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                Back to Zine Deck
              </button>
            </div>
          </div>
        )}

        {/* STAGE: NUKING / FLASHBANG IN PROGRESS */}
        {isNuking && (
          <div
            className="mt-8 p-6 rounded-md space-y-4 text-center"
            style={{ backgroundColor: "#33302c", border: "2.5px solid #F5CE42" }}
          >
            <p className="font-mono-code text-xs font-black uppercase tracking-widest text-[#F5CE42]">
              Flashbang Active
            </p>
            <div
              className="w-full h-3 rounded-sm overflow-hidden"
              style={{ backgroundColor: "#242321", border: "1.5px solid #F5CE42" }}
              aria-hidden="true"
            >
              <div
                className="h-full"
                style={{
                  width: `${Math.max(3, Math.round(nukeProgress * 100))}%`,
                  backgroundColor: "#F5CE42",
                }}
              />
            </div>
            {statusNote && (
              <p className="text-xs font-mono-code text-[#FFF3B0]">{statusNote}</p>
            )}
          </div>
        )}

        {/* STAGE: POST-NUKE AFTERMATH + CALL SOMEONE IN CHINA */}
        {isNukeAftermath && (
          <div className="mt-8 space-y-6 bb-panel-enter">
            <div
              className="p-5 sm:p-6 rounded-md flex flex-col sm:flex-row items-center gap-5"
              style={{
                backgroundColor: "#33302c",
                border: "2.5px solid #F5CE42",
                boxShadow: "4px 4px 0 #856B4F",
              }}
            >
              <ThinkingSticker size={76} bob tilt="left" className="shrink-0 bb-sticker-on-dark" />
              <div className="space-y-1.5 text-center sm:text-left min-w-0">
                <p className="font-mono-code text-xs font-black uppercase tracking-widest text-[#F5CE42]">
                  Post-Nuke Report
                </p>
                <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#FFFBF2]">
                  Survived {blastCount} button blast{blastCount === 1 ? "" : "s"} &amp; {nukeCount} flashbang nuke{nukeCount === 1 ? "" : "s"}. One final dare remains...
                </p>
              </div>
            </div>

            {/* CALL SOMEONE IN CHINA CARD */}
            <div
              className="rounded-md p-6 sm:p-7 space-y-4"
              style={{
                backgroundColor: "#F4EBDD",
                color: "#242321",
                border: "3px solid #242321",
                boxShadow: "6px 6px 0 #F5CE42",
              }}
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div
                  className="w-20 h-20 rounded-full overflow-hidden shrink-0 flex items-center justify-center"
                  style={{
                    backgroundColor: "#242321",
                    border: "3px solid #242321",
                    boxShadow: "3px 3px 0 #F5CE42",
                  }}
                >
                  {avatarFailed ? (
                    <PhoneCall size={30} className="text-[#F5CE42]" aria-hidden="true" />
                  ) : (
                    <img
                      src={CHINA_CALL_AVATAR_SRC}
                      alt="Mystery contact from China"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm font-mono-code text-[11px] font-black uppercase tracking-widest"
                    style={{ backgroundColor: "#242321", color: "#F5CE42" }}
                  >
                    Final Escalation · 3-Clip Prank
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-black leading-tight">
                    Call Someone in China
                  </h2>
                  <p className="text-sm text-[#554635]">
                    Unlocks the secret <strong>Baddie Bad Boy</strong> badge if you survive the call.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCallChinaClick}
                className="w-full min-h-[68px] px-6 py-4 rounded-md font-display text-xl sm:text-2xl font-black uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-1 active:translate-y-0.5 active:scale-[0.98] inline-flex items-center justify-center gap-3"
                style={{
                  backgroundColor: "#C84B2A",
                  color: "#FFFBF2",
                  border: "3.5px solid #242321",
                  boxShadow: "0 6px 0 #242321",
                }}
              >
                <PhoneCall size={24} aria-hidden="true" />
                <span>Call Someone in China</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2.5px solid #FFFBF2",
                  boxShadow: "4px 4px 0 #856B4F",
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Reset All</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("home")}
                className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded font-bold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#F4EBDD",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                Back to Home
              </button>
            </div>
          </div>
        )}

        {/* STAGE: CALLER UI (CLIP 1 RINGING -> CLIP 2 DEXTER MORGAN -> CLIP 3 EXPLOSION) */}
        {isCallingActive && (
          <div className="mt-8 space-y-5 bb-panel-enter">
            <div
              className={`max-w-sm mx-auto rounded-xl p-6 sm:p-7 space-y-5 text-center ${
                isCallingRinging && !reduced ? "bb-dnc-phone-vibrate" : ""
              }`}
              style={{
                backgroundColor: isCallingRinging ? "#F4EBDD" : "#1c1a18",
                color: isCallingRinging ? "#242321" : "#FFFBF2",
                border: `3.5px solid ${isCallingRinging ? "#242321" : "#F5CE42"}`,
                boxShadow: isCallingRinging ? "7px 7px 0 #F5CE42" : "7px 7px 0 #C84B2A",
              }}
            >
              {/* Call header */}
              <div className="space-y-1">
                <p
                  className="font-mono-code text-xs font-black uppercase tracking-widest"
                  style={{ color: isCallingRinging ? "#856B4F" : "#F5CE42" }}
                >
                  {isCallingRinging
                    ? "CALLING CHINA..."
                    : isCallingDexter
                    ? "LINE CONNECTED..."
                    : "SIGNAL LOST..."}
                </p>
                <p className="font-display text-xl font-black leading-tight">
                  {isCallingRinging
                    ? "YOUR PHONE LINGING"
                    : isCallingDexter
                    ? "HOLD ON... DEXTER MORGAN?!"
                    : "BOOM!!"}
                </p>
              </div>

              {/* Contact Avatar */}
              <div className="relative mx-auto w-32 h-32 sm:w-36 sm:h-36">
                <div
                  className="w-full h-full rounded-full overflow-hidden flex items-center justify-center"
                  style={{
                    backgroundColor: "#242321",
                    border: `4px solid ${isCallingRinging ? "#242321" : "#F5CE42"}`,
                    boxShadow: isCallingRinging ? "0 6px 0 #242321" : "0 6px 0 #C84B2A",
                  }}
                >
                  {avatarFailed ? (
                    <PhoneCall size={44} className="text-[#F5CE42]" aria-hidden="true" />
                  ) : (
                    <img
                      src={CHINA_CALL_AVATAR_SRC}
                      alt="Caller profile picture"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="absolute -bottom-2 -right-2">
                  <ThinkingSticker
                    size={52}
                    bob={isCallingRinging || isCallingDexter}
                    tilt={isCallingDexter ? "right" : "left"}
                    className={isCallingRinging ? "" : "bb-sticker-on-dark"}
                  />
                </div>
              </div>

              {/* Progress bar */}
              <div
                className="w-full h-2.5 rounded-sm overflow-hidden"
                style={{
                  backgroundColor: isCallingRinging ? "#FFFBF2" : "#3a3733",
                  border: `1.5px solid ${isCallingRinging ? "#242321" : "#F5CE42"}`,
                }}
                aria-hidden="true"
              >
                <div
                  className="h-full transition-[width] duration-150 ease-linear"
                  style={{
                    width: `${Math.max(4, callProgress)}%`,
                    backgroundColor: isCallingRinging ? "#C84B2A" : "#F5CE42",
                  }}
                />
              </div>

              {/* Controls */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded font-extrabold text-xs cursor-pointer active:scale-[0.98]"
                  style={{
                    backgroundColor: "#FFFBF2",
                    color: "#242321",
                    border: "2px solid #242321",
                  }}
                >
                  {isMuted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
                  <span>{isMuted ? "Unmute" : "Mute"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopCallAudio}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded font-black text-xs uppercase tracking-wider cursor-pointer active:scale-[0.98]"
                  style={{
                    backgroundColor: "#C84B2A",
                    color: "#FFFBF2",
                    border: "2px solid #242321",
                  }}
                >
                  <Square size={14} fill="currentColor" aria-hidden="true" />
                  <span>Stop Audio</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE: BADDIE BAD BOY BADGE UNLOCKED */}
        {isBaddieAftermath && (
          <div className="mt-8 space-y-6 bb-panel-enter">
            <div
              className="rounded-md p-6 sm:p-8 flex flex-col items-center text-center gap-4"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "3.5px solid #242321",
                boxShadow: "6px 6px 0 #C84B2A",
              }}
            >
              <div className="flex items-center justify-center gap-4">
                <div
                  className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center shrink-0"
                  style={{ backgroundColor: "#242321", border: "3px solid #242321" }}
                >
                  {avatarFailed ? (
                    <Award size={28} className="text-[#F5CE42]" aria-hidden="true" />
                  ) : (
                    <img
                      src={CHINA_CALL_AVATAR_SRC}
                      alt="Mystery contact badge avatar"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <ThinkingSticker size={76} bob tilt="right" className="shrink-0" />
              </div>

              <div className="space-y-1.5">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm font-mono-code text-xs font-black uppercase tracking-widest"
                  style={{ backgroundColor: "#242321", color: "#F5CE42" }}
                >
                  <Award size={14} aria-hidden="true" />
                  <span>😈 Baddie Bad Boy</span>
                </span>
                <p className="font-display text-2xl sm:text-3xl font-black leading-tight">
                  Badge Earned &amp; Saved Locally
                </p>
                <p className="text-sm font-semibold text-[#3f321e] max-w-md mx-auto">
                  Check the Local Zine Badges shelf on the Homepage—<strong>Baddie Bad Boy</strong> is now permanently unlocked on this device.
                </p>
              </div>
            </div>

            {/* Send to Friends Share Panel */}
            <div
              className="rounded-md p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: "#FFFBF2",
                color: "#242321",
                border: "3px solid #F5CE42",
                boxShadow: "6px 6px 0 #856B4F",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Video size={18} className="text-[#C84B2A] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-xl sm:text-2xl font-black leading-tight">
                    Send to Friends
                  </h2>
                </div>
                {missionResult && (
                  <span
                    className="font-mono-code text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-sm"
                    style={{
                      backgroundColor: "#F4EBDD",
                      color: "#242321",
                      border: "1.5px solid #242321",
                    }}
                  >
                    {missionResult.kind === "video" ? "WEBM REPLAY" : "PNG RECAP"} ·{" "}
                    {formatMissionTime(missionResult.durationMs)}
                  </span>
                )}
              </div>

              {missionFinalizing && (
                <div
                  role="status"
                  className="p-4 rounded border-2 border-dashed border-[#856B4F] text-sm font-bold text-[#554635] text-center"
                  style={{ backgroundColor: "#F4EBDD" }}
                >
                  Wrapping up your mission clip...
                </div>
              )}

              {!missionFinalizing && missionResult && (
                <div className="space-y-4">
                  {missionResult.fallbackReason && (
                    <p
                      className="text-xs font-bold px-3 py-2 rounded border-2 border-[#242321]"
                      style={{ backgroundColor: "#FFF3B0", color: "#242321" }}
                    >
                      {missionResult.fallbackReason}
                    </p>
                  )}

                  {/* Inline Preview */}
                  <div
                    className="rounded-md overflow-hidden"
                    style={{
                      backgroundColor: "#242321",
                      border: "2.5px solid #242321",
                    }}
                  >
                    {missionResult.kind === "video" ? (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={missionResult.url}
                        className="w-full max-h-[420px] object-contain block mx-auto"
                      />
                    ) : (
                      <img
                        src={missionResult.url}
                        alt="BananaBot 1.7 Baddie Mission recap card"
                        loading="lazy"
                        decoding="async"
                        className="w-full max-h-[420px] object-contain block mx-auto bg-[#FFFBF2]"
                      />
                    )}
                  </div>

                  {/* Pre-filled Share Caption */}
                  <div
                    className="p-3 rounded border-2 border-dashed border-[#856B4F] text-xs sm:text-sm font-medium text-[#3f321e] select-all"
                    style={{ backgroundColor: "#F4EBDD" }}
                  >
                    &ldquo;{MISSION_SHARE_TEXT}&rdquo;
                  </div>

                  {/* Primary Share / Download Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleShareMission}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                      style={{
                        backgroundColor: "#C84B2A",
                        color: "#FFFBF2",
                        border: "2.5px solid #242321",
                        boxShadow: "3px 3px 0 #242321",
                      }}
                    >
                      <Share2 size={16} aria-hidden="true" />
                      <span>Share with Friends</span>
                    </button>

                    <a
                      href={missionResult.url}
                      download={missionResult.filename}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                      style={{
                        backgroundColor: "#F5CE42",
                        color: "#242321",
                        border: "2.5px solid #242321",
                        boxShadow: "3px 3px 0 #242321",
                      }}
                    >
                      <Download size={16} aria-hidden="true" />
                      <span>
                        Download {missionResult.kind === "video" ? "Clip" : "Card"}
                      </span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={copySharePayload}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-transform active:scale-[0.98]"
                    style={{
                      backgroundColor: copiedShare ? "#FFF3B0" : "#F4EBDD",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {copiedShare ? (
                      <>
                        <Check size={15} aria-hidden="true" />
                        <span>Copied! Go traumatize your group chat.</span>
                      </>
                    ) : (
                      <>
                        <Copy size={15} aria-hidden="true" />
                        <span>Copy Share Caption + Mission Link</span>
                      </>
                    )}
                  </button>

                  {shareNotice && (
                    <p className="text-xs font-bold text-[#7A271A]" role="status">
                      {shareNotice}
                    </p>
                  )}

                  {/* Mission Timeline Log */}
                  {missionResult.log.length > 0 && (
                    <div
                      className="rounded p-3.5 space-y-2"
                      style={{
                        backgroundColor: "#F4EBDD",
                        border: "2px solid #242321",
                      }}
                    >
                      <p className="font-mono-code text-[11px] font-black uppercase tracking-widest text-[#856B4F]">
                        Mission Timeline · {missionResult.log.length} Steps
                      </p>
                      <ol className="space-y-1 font-mono-code text-xs text-[#242321]">
                        {missionResult.log.map((entry, idx) => (
                          <li key={`${entry.id}-${idx}`} className="flex items-baseline gap-2.5">
                            <span className="font-black text-[#C84B2A] tabular-nums shrink-0 w-12">
                              +{formatMissionTime(entry.atMs)}
                            </span>
                            <span className="font-semibold">{entry.label}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {!missionFinalizing && !missionResult && (
                <div className="space-y-3">
                  <p className="text-sm text-[#554635]">
                    {shareNotice ??
                      "Recording was turned off for this run. Hit Record Again below with the Record Mission toggle checked to generate a shareable clip!"}
                  </p>
                  <button
                    type="button"
                    onClick={copySharePayload}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded font-extrabold text-xs uppercase tracking-wider cursor-pointer active:scale-[0.98]"
                    style={{
                      backgroundColor: copiedShare ? "#FFF3B0" : "#F4EBDD",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {copiedShare ? (
                      <>
                        <Check size={15} aria-hidden="true" />
                        <span>Copied! Go traumatize your group chat.</span>
                      </>
                    ) : (
                      <>
                        <Copy size={15} aria-hidden="true" />
                        <span>Copy Share Caption + Mission Link</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleResetAll}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded font-black text-sm uppercase tracking-wider cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2.5px solid #FFFBF2",
                  boxShadow: "4px 4px 0 #856B4F",
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Record Again / Reset</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelMissionRecording();
                  onNavigate("home");
                }}
                className="inline-flex items-center justify-center min-h-[48px] px-5 py-3 rounded font-bold text-sm cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: "#F4EBDD",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                View Badges on Home
              </button>
            </div>
          </div>
        )}
      </section>

      {/* First button & Call China simultaneous full-viewport explosion portal */}
      {(isExploding || isCallingExploding) &&
        !reducedSnap &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] pointer-events-none overflow-hidden flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="absolute inset-0 bb-dnc-flash" />
            <div className="bb-dnc-ring bb-dnc-ring-1" />
            <div className="bb-dnc-ring bb-dnc-ring-2" />
            {isCallingExploding && <div className="bb-dnc-nuke-ring bb-dnc-nuke-ring-3" />}
            <div
              className="relative z-10 px-6 py-3 rounded-md font-display text-4xl sm:text-6xl font-black uppercase tracking-tight bb-dnc-boom-pop"
              style={{
                backgroundColor: "#F5CE42",
                color: "#242321",
                border: "4px solid #242321",
                boxShadow: "8px 8px 0 #C84B2A",
              }}
            >
              {isCallingExploding ? "BADDIE BOOM!" : "KABOOM!"}
            </div>
            {(isCallingExploding ? [...BLAST_DEBRIS, ...CALL_EXTRA_DEBRIS] : BLAST_DEBRIS).map(
              (piece) => {
                const style = {
                  "--dx": piece.dx,
                  "--dy": piece.dy,
                  "--rot": piece.rot,
                  animationDelay: piece.delay,
                  animationDuration: piece.duration,
                } as React.CSSProperties;

                if (piece.kind === "sticker") {
                  return (
                    <div key={`exp-${piece.id}`} className="bb-dnc-debris" style={style}>
                      <ThinkingSticker size={piece.size} tilt="none" className="bb-sticker-on-dark" />
                    </div>
                  );
                }
                if (piece.kind === "banana") {
                  return (
                    <div key={`exp-${piece.id}`} className="bb-dnc-debris" style={style}>
                      <BananaMark size={piece.size} />
                    </div>
                  );
                }
                if (piece.kind === "stamp") {
                  return (
                    <div
                      key={`exp-${piece.id}`}
                      className="bb-dnc-debris px-3 py-1 rounded-sm font-mono-code font-black uppercase tracking-wider"
                      style={{
                        ...style,
                        backgroundColor: piece.color,
                        color: piece.color === "#242321" || piece.color === "#C84B2A" ? "#FFFBF2" : "#242321",
                        border: `2.5px solid ${piece.borderColor}`,
                        fontSize: `${piece.size}px`,
                        boxShadow: "4px 4px 0 rgba(36,35,33,0.45)",
                      }}
                    >
                      {piece.label}
                    </div>
                  );
                }
                return (
                  <div
                    key={`exp-${piece.id}`}
                    className="bb-dnc-debris rounded-[2px]"
                    style={{
                      ...style,
                      width: piece.aspectW ?? piece.size,
                      height: piece.aspectH ?? piece.size,
                      backgroundColor: piece.color,
                      border: `2px solid ${piece.borderColor}`,
                    }}
                  />
                );
              }
            )}
          </div>,
          document.body
        )}

      {/* Always-clickable Stop Audio HUD during Call Explosion */}
      {isCallingExploding &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-0 z-[130] px-4 flex justify-center pointer-events-none">
            <div
              className="pointer-events-auto max-w-sm w-full rounded-md p-3 flex items-center gap-2"
              style={{
                backgroundColor: "#242321",
                color: "#FFFBF2",
                border: "3px solid #F5CE42",
                boxShadow: "5px 5px 0 #C84B2A",
              }}
            >
              <button
                type="button"
                onClick={handleStopCallAudio}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded font-black text-xs uppercase tracking-wider cursor-pointer active:scale-[0.98]"
                style={{
                  backgroundColor: "#F5CE42",
                  color: "#242321",
                  border: "2px solid #242321",
                }}
              >
                <Square size={14} fill="currentColor" aria-hidden="true" />
                <span>Stop Audio</span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Nuke explosion + live audio-synced flashbang portal */}
      {isNuking &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[110] pointer-events-none overflow-hidden">
            <div
              className="absolute inset-0 transition-opacity duration-100 ease-linear"
              style={{
                backgroundColor: reducedSnap ? "#FFF3B0" : "#FFFFFF",
                opacity: flashOpacity,
              }}
              aria-hidden="true"
            />

            {nukeBlastActive && !reducedSnap && (
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <div className="bb-dnc-nuke-ring bb-dnc-nuke-ring-1" />
                <div className="bb-dnc-nuke-ring bb-dnc-nuke-ring-2" />
                <div className="bb-dnc-nuke-ring bb-dnc-nuke-ring-3" />
                <div
                  className="relative z-10 px-6 py-3 rounded-md font-display text-4xl sm:text-7xl font-black uppercase tracking-tight bb-dnc-boom-pop"
                  style={{
                    backgroundColor: "#242321",
                    color: "#F5CE42",
                    border: "4px solid #F5CE42",
                    boxShadow: "10px 10px 0 #C84B2A",
                  }}
                >
                  GAH DAYUM!
                </div>
                {[...BLAST_DEBRIS, ...NUKE_EXTRA_DEBRIS].map((piece) => {
                  const style = {
                    "--dx": piece.dx,
                    "--dy": piece.dy,
                    "--rot": piece.rot,
                    animationDelay: piece.delay,
                    animationDuration: piece.duration,
                  } as React.CSSProperties;

                  if (piece.kind === "sticker") {
                    return (
                      <div key={`nuke-${piece.id}`} className="bb-dnc-debris" style={style}>
                        <ThinkingSticker size={piece.size} tilt="none" className="bb-sticker-on-dark" />
                      </div>
                    );
                  }
                  if (piece.kind === "banana") {
                    return (
                      <div key={`nuke-${piece.id}`} className="bb-dnc-debris" style={style}>
                        <BananaMark size={piece.size} />
                      </div>
                    );
                  }
                  if (piece.kind === "stamp") {
                    return (
                      <div
                        key={`nuke-${piece.id}`}
                        className="bb-dnc-debris px-3 py-1 rounded-sm font-mono-code font-black uppercase tracking-wider"
                        style={{
                          ...style,
                          backgroundColor: piece.color,
                          color: piece.color === "#242321" || piece.color === "#C84B2A" ? "#FFFBF2" : "#242321",
                          border: `2.5px solid ${piece.borderColor}`,
                          fontSize: `${piece.size}px`,
                          boxShadow: "4px 4px 0 rgba(36,35,33,0.45)",
                        }}
                      >
                        {piece.label}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={`nuke-${piece.id}`}
                      className="bb-dnc-debris rounded-[2px]"
                      style={{
                        ...style,
                        width: piece.aspectW ?? piece.size,
                        height: piece.aspectH ?? piece.size,
                        backgroundColor: piece.color,
                        border: `2px solid ${piece.borderColor}`,
                      }}
                    />
                  );
                })}
              </div>
            )}

            <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-0 z-[130] px-4 flex justify-center pointer-events-none">
              <div
                className="pointer-events-auto max-w-md w-full rounded-md p-3.5 sm:p-4 space-y-2.5"
                role="status"
                aria-live="assertive"
                style={{
                  backgroundColor: "#242321",
                  color: "#FFFBF2",
                  border: "3px solid #F5CE42",
                  boxShadow: "6px 6px 0 #C84B2A",
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono-code font-black uppercase tracking-wider text-[#F5CE42]">
                  <span>
                    {reducedSnap
                      ? "FLASHBANG ACTIVE · REDUCED MOTION"
                      : "FLASHBANG ACTIVE"}
                  </span>
                  <span className="tabular-nums">{Math.round(nukeProgress * 100)}%</span>
                </div>
                <div
                  className="w-full h-2.5 rounded-sm overflow-hidden"
                  style={{ backgroundColor: "#3a3733", border: "1.5px solid #F5CE42" }}
                  aria-hidden="true"
                >
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.max(3, Math.round(nukeProgress * 100))}%`,
                      backgroundColor: "#F5CE42",
                    }}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded font-extrabold text-xs cursor-pointer active:scale-[0.98]"
                    style={{
                      backgroundColor: "#F4EBDD",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    {isMuted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
                    <span>{isMuted ? "Unmute" : "Mute"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStopNukeFlashbang}
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded font-black text-xs uppercase tracking-wider cursor-pointer active:scale-[0.98]"
                    style={{
                      backgroundColor: "#F5CE42",
                      color: "#242321",
                      border: "2px solid #242321",
                    }}
                  >
                    <Square size={14} fill="currentColor" aria-hidden="true" />
                    <span>Stop SFX / Clear Flashbang</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
