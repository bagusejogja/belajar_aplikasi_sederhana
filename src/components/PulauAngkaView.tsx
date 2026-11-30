'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Flame,
  Clock,
  Star,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  History,
  Settings,
  Sparkles,
  Award,
  Compass,
  ArrowRight,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ChevronRight,
  Trash2,
  BookOpen,
  Zap,
  Target,
  Smile,
  Check,
  TrendingUp,
  Share2,
  Printer,
  Lightbulb,
  Heart,
  Copy,
  BarChart2,
  RefreshCw,
  Eye,
  Grid,
  Shield,
  User,
  Medal,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';

// ==========================================
// AUDIO SYNTHESIZER (Web Audio API)
// ==========================================
class SoundSynth {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', delay: number = 0, vol: number = 0.15) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.03);
    } catch (e) {
      // Audio playback safety catch
    }
  }

  ok() {
    this.tone(523.25, 0.08, 'triangle', 0, 0.16); // C5
    this.tone(659.25, 0.09, 'triangle', 0.05, 0.18); // E5
    this.tone(783.99, 0.14, 'triangle', 0.11, 0.22); // G5
  }

  no() {
    this.tone(300, 0.08, 'sine', 0, 0.16);
    this.tone(200, 0.2, 'sine', 0.06, 0.14);
  }

  heartBreak() {
    this.tone(280, 0.12, 'sawtooth', 0, 0.18);
    this.tone(180, 0.25, 'sawtooth', 0.08, 0.2);
  }

  tap() {
    this.tone(580, 0.03, 'sine', 0, 0.07);
  }

  streak(combo: number) {
    const base = Math.min(880, 523 + combo * 40);
    this.tone(base, 0.08, 'triangle', 0, 0.16);
    this.tone(base * 1.25, 0.1, 'triangle', 0.05, 0.18);
    this.tone(base * 1.5, 0.15, 'triangle', 0.1, 0.22);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.14, 'triangle', i * 0.07, 0.18));
    setTimeout(() => {
      [783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.26, 'triangle', i * 0.09, 0.22));
    }, 320);
  }
}

const sfx = new SoundSynth();

// ==========================================
// TIPE DATA & MODEL
// ==========================================
export interface QuestionItem {
  id: string;
  a: number;
  b: number;
  ans: number;
  userAns?: number | null;
  isCorrect?: boolean;
  timeSpentMs?: number;
  isSkipped?: boolean;
  isCore?: boolean;
}

export interface ScoreHistoryItem {
  id: string;
  playerName: string;
  date: string;
  timestamp: number;
  mode: string;
  selectedNumbers: number[];
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracy: number;
  avgTimeSec: number;
  score: number;
  stars: number;
  title: string;
}

export interface MatrixCellStatus {
  attempts: number;
  correct: number;
  fastestMs: number;
  lastStatus: 'none' | 'slow' | 'master' | 'learning';
}

const CORE_NUMBERS = [3, 4, 6, 7, 8];
export const isCoreFact = (a: number, b: number) => {
  return CORE_NUMBERS.includes(a) && CORE_NUMBERS.includes(b);
};

// Database Jurus Kilat (Mnemonic)
export const getMnemonicTrick = (a: number, b: number): string => {
  const min = Math.min(a, b);
  const max = Math.max(a, b);

  if (min === 1) return `Angka berapa pun dikali 1 hasilnya tetap angka itu (${max})!`;
  if (min === 10) return `Tinggal tambahkan angka 0 di belakangnya: ${max}0!`;
  if (min === 2) return `Perkalian 2 sama dengan penjumlahan kembar: ${max} + ${max} = ${2 * max}!`;
  if (min === 5) return `Perkalian 5 selalu berakhiran 0 atau 5. Seperti melompat 5 angka!`;
  if (min === 9) {
    const tens = max - 1;
    const units = 9 - tens;
    return `Jurus Jari 9: Puluhannya (${max} - 1 = ${tens}), satuannya (9 - ${tens} = ${units}) ➔ Jadi ${tens}${units}!`;
  }
  if (min === max) {
    return `Angka Kembar: ${min} × ${min} = ${min * min}! Hafalkan pola kuadratnya ya!`;
  }

  if (min === 7 && max === 8) return `Jurus 5-6-7-8 Berurutan: 56 = 7 × 8! Selalu ingat deretan 5, 6, 7, 8!`;
  if (min === 6 && max === 7) return `Jurus 42: "Enam kali tujuh empat puluh dua (42)"!`;
  if (min === 6 && max === 8) return `Jurus Enam Delapan: 6 × 8 = 48 (keduanya berakhiran delapan)!`;
  if (min === 3 && max === 8) return `Jurus Jam: Sehari semalam ada 24 jam ➔ 3 × 8 = 24!`;
  if (min === 4 && max === 8) return `Jurus Dobel: 2 × 8 = 16 ➔ 16 + 16 = 32!`;
  if (min === 4 && max === 7) return `Jurus Dobel: 2 × 7 = 14 ➔ 14 + 14 = 28!`;
  if (min === 3 && max === 7) return `Jurus Usia Muda: 3 × 7 = 21!`;
  if (min === 3 && max === 4) return `Jurus 1 Lusin: 1 lusin isi 12 ➔ 3 × 4 = 12!`;
  if (min === 3 && max === 6) return `Jurus Dobel: 3 × 3 = 9 ➔ 9 + 9 = 18!`;
  if (min === 4 && max === 6) return `Jurus 24 Jam: 4 × 6 = 24!`;

  return `Pecah perkaliannya: ${min} × ${max} = ${min * max}. Latih terus sampai hafal kilat!`;
};

// ==========================================
// KOMPONEN MAKHLUK PULAU ANGKA (SVG ANIMATED)
// ==========================================
const CREATURE_PALETTES = [
  { primary: '#FF6B4A', light: '#FFE4DE', glow: '#FF8A65' },
  { primary: '#0F8F8A', light: '#D4F5F2', glow: '#26A69A' },
  { primary: '#7B61FF', light: '#E8E2FF', glow: '#9575CD' },
  { primary: '#FFA000', light: '#FFF3E0', glow: '#FFB74D' },
  { primary: '#2FA463', light: '#DCF5E6', glow: '#66BB6A' },
  { primary: '#FF4081', light: '#FCE4EC', glow: '#FF80AB' },
  { primary: '#1976D2', light: '#E3F2FD', glow: '#42A5F5' },
];

const CreatureAvatar: React.FC<{
  seed: number;
  stage?: 'egg' | 'hatch' | 'adult' | 'gold';
  expression?: 'normal' | 'happy' | 'oops' | 'thinking';
  size?: number;
  isFloating?: boolean;
  hasStreakAura?: boolean;
  className?: string;
}> = ({ seed, stage = 'adult', expression = 'normal', size = 80, isFloating = true, hasStreakAura = false, className = '' }) => {
  const p = CREATURE_PALETTES[Math.abs(seed) % CREATURE_PALETTES.length];
  const shapeType = Math.abs(seed) % 4;

  if (stage === 'egg') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={`filter drop-shadow-md ${className}`}>
        <ellipse cx="50" cy="55" rx="34" ry="42" fill={p.light} stroke="#2D3748" strokeWidth="3.5" />
        <circle cx="42" cy="45" r="7" fill={p.primary} opacity="0.8" />
        <circle cx="58" cy="62" r="9" fill={p.primary} opacity="0.8" />
        <circle cx="40" cy="72" r="5" fill={p.primary} opacity="0.8" />
        <path d="M46 25 Q 50 18 54 25" stroke="#CBD5E0" strokeWidth="2" fill="none" />
      </svg>
    );
  }

  return (
    <div className={`relative inline-block ${isFloating ? 'animate-float' : ''} ${className}`}>
      {hasStreakAura && (
        <div className="absolute inset-0 rounded-full bg-gradient-to-t from-orange-500/40 via-amber-400/30 to-transparent blur-md -z-10 animate-pulse" />
      )}

      <svg width={size} height={size} viewBox="0 0 100 100" className="filter drop-shadow-lg transition-transform duration-300">
        {stage === 'gold' && (
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#FFD700"
            strokeWidth="4"
            strokeDasharray="6 4"
            className="animate-spin"
            style={{ animationDuration: '6s' }}
          />
        )}

        {shapeType === 0 && (
          <path
            d="M50 12 C74 10 90 30 87 54 C84 78 66 90 46 87 C24 84 10 66 13 44 C16 24 30 13 50 12Z"
            fill={stage === 'gold' ? '#FFD54F' : p.primary}
            stroke="#1A202C"
            strokeWidth="3.5"
          />
        )}
        {shapeType === 1 && (
          <rect
            x="20"
            y="18"
            width="60"
            height="64"
            rx="24"
            fill={stage === 'gold' ? '#FFD54F' : p.primary}
            stroke="#1A202C"
            strokeWidth="3.5"
          />
        )}
        {shapeType === 2 && (
          <path
            d="M50 10 C68 28 85 48 85 66 C85 82 70 90 50 90 C30 90 15 82 15 66 C15 48 32 28 50 10Z"
            fill={stage === 'gold' ? '#FFD54F' : p.primary}
            stroke="#1A202C"
            strokeWidth="3.5"
          />
        )}
        {shapeType === 3 && (
          <polygon
            points="50,12 86,34 86,70 50,90 14,70 14,34"
            fill={stage === 'gold' ? '#FFD54F' : p.primary}
            stroke="#1A202C"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        )}

        <ellipse cx="50" cy="62" rx="20" ry="16" fill={p.light} opacity="0.65" />

        {expression === 'happy' ? (
          <g stroke="#1A202C" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M35 44 Q 42 35 49 44" />
            <path d="M51 44 Q 58 35 65 44" />
          </g>
        ) : expression === 'oops' ? (
          <g fill="#1A202C">
            <circle cx="41" cy="42" r="5" />
            <circle cx="59" cy="42" r="5" />
            <ellipse cx="50" cy="58" rx="6" ry="7" fill="#1A202C" />
          </g>
        ) : (
          <g fill="#1A202C">
            <circle cx="41" cy="42" r="5.5" />
            <circle cx="43" cy="40" r="2" fill="#FFFFFF" />
            <circle cx="59" cy="42" r="5.5" />
            <circle cx="61" cy="40" r="2" fill="#FFFFFF" />
          </g>
        )}

        {expression === 'happy' && (
          <path d="M41 55 Q 50 67 59 55" stroke="#1A202C" strokeWidth="3" strokeLinecap="round" fill="#FF80AB" />
        )}
        {expression === 'normal' && (
          <path d="M44 55 Q 50 61 56 55" stroke="#1A202C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        )}

        <circle cx="32" cy="49" r="4.5" fill="#FF80AB" opacity="0.75" />
        <circle cx="68" cy="49" r="4.5" fill="#FF80AB" opacity="0.75" />

        <ellipse cx="38" cy="88" rx="7" ry="4" fill="#1A202C" />
        <ellipse cx="62" cy="88" rx="7" ry="4" fill="#1A202C" />

        {stage === 'gold' && (
          <polygon points="40,16 45,6 50,14 55,6 60,16" fill="#FFD700" stroke="#1A202C" strokeWidth="2" />
        )}
      </svg>
    </div>
  );
};

// ==========================================
// HALAMAN UTAMA LATIHAN SOAL - PULAU ANGKA
// ==========================================
export default function LatihanSoalPulauAngka() {
  // Mode Navigasi Tampilan
  const [activeTab, setActiveTab] = useState<'bermain' | 'matrix' | 'bestiary' | 'histori'>('bermain');

  // Profil Pemain
  const [playerName, setPlayerName] = useState<string>('Petualang Hebat');
  const [isEditingName, setIsEditingName] = useState<boolean>(false);

  // Pengaturan Soal Tersimpan
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9]);
  const [drillDuration, setDrillDuration] = useState<number>(30);
  const [questionCountLimit, setQuestionCountLimit] = useState<number>(10);
  const [drillMode, setDrillMode] = useState<'timer' | 'count' | 'survival'>('count');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Status Game / Kuis
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'result'>('idle');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [currentInput, setCurrentInput] = useState<string>('');
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [lives, setLives] = useState<number>(3); // Khusus Mode Survival
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [cardFeedback, setCardFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [startTime, setStartTime] = useState<number>(0);
  const [questionStartTime, setQuestionStartTime] = useState<number>(0);
  const [currentQuestionDuration, setCurrentQuestionDuration] = useState<number>(0);

  // Fitur Edukatif & Pembuktian Visual
  const [showTrick, setShowTrick] = useState<boolean>(false);
  const [showVisualProof, setShowVisualProof] = useState<boolean>(false);
  const [isProofFlipped, setIsProofFlipped] = useState<boolean>(false);

  // Modal Sertifikat Resmi
  const [showCertificate, setShowCertificate] = useState<boolean>(false);

  // Filter Ensiklopedia Makhluk (Bestiary)
  const [bestiaryFilter, setBestiaryFilter] = useState<'all' | 'bandel' | 'gold' | 'learning'>('all');

  // Hasil Sesi Ini
  const [lastResult, setLastResult] = useState<{
    totalQuestions: number;
    correctCount: number;
    wrongCount: number;
    skippedCount: number;
    accuracy: number;
    avgTimeSec: number;
    score: number;
    stars: number;
    title: string;
    fastCount: number;
    reviewItems: QuestionItem[];
    failedQuestions: QuestionItem[];
    isSurvivalOver?: boolean;
  } | null>(null);

  // Histori Nilai & Matriks Tersimpan
  const [scoreHistory, setScoreHistory] = useState<ScoreHistoryItem[]>([]);
  const [matrixData, setMatrixData] = useState<Record<string, MatrixCellStatus>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const questionLiveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Inisialisasi Data dari LocalStorage
  useEffect(() => {
    try {
      const savedName = localStorage.getItem('pulau_angka_player_name');
      if (savedName) setPlayerName(savedName);

      const savedNums = localStorage.getItem('pulau_angka_selected_numbers');
      if (savedNums) setSelectedNumbers(JSON.parse(savedNums));

      const savedDuration = localStorage.getItem('pulau_angka_duration');
      if (savedDuration) setDrillDuration(Number(savedDuration));

      const savedMode = localStorage.getItem('pulau_angka_mode');
      if (savedMode === 'timer' || savedMode === 'count' || savedMode === 'survival') setDrillMode(savedMode);

      const savedCount = localStorage.getItem('pulau_angka_qcount');
      if (savedCount) setQuestionCountLimit(Number(savedCount));

      const savedMute = localStorage.getItem('pulau_angka_muted');
      if (savedMute !== null) {
        const isMuted = savedMute === 'true';
        setSoundEnabled(!isMuted);
        sfx.muted = isMuted;
      }

      const savedHistory = localStorage.getItem('pulau_angka_history');
      if (savedHistory) setScoreHistory(JSON.parse(savedHistory));

      const savedMatrix = localStorage.getItem('pulau_angka_matrix');
      if (savedMatrix) setMatrixData(JSON.parse(savedMatrix));
    } catch (e) {
      console.error('Error membaca data tersimpan:', e);
    }
  }, []);

  const handleSaveName = (name: string) => {
    const clean = name.trim() || 'Petualang Hebat';
    setPlayerName(clean);
    localStorage.setItem('pulau_angka_player_name', clean);
    setIsEditingName(false);
    toast.success(`Halo, ${clean}! Namamu sudah tersimpan di Sertifikat.`);
  };

  // Timer Detik Berjalan per Soal
  useEffect(() => {
    if (gameState === 'playing') {
      questionLiveTimerRef.current = setInterval(() => {
        if (questionStartTime > 0) {
          setCurrentQuestionDuration(Number(((Date.now() - questionStartTime) / 1000).toFixed(1)));
        }
      }, 100);
    } else {
      if (questionLiveTimerRef.current) clearInterval(questionLiveTimerRef.current);
    }
    return () => {
      if (questionLiveTimerRef.current) clearInterval(questionLiveTimerRef.current);
    };
  }, [gameState, questionStartTime]);

  // Efek Confetti Partikel Ringan
  const launchConfetti = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: string;
      size: number;
      rotation: number;
      vRot: number;
      alpha: number;
    }> = [];

    const colors = ['#FF6B4A', '#FFC93C', '#0F8F8A', '#7B61FF', '#2FA463', '#FF4FA3', '#2F80ED'];

    for (let i = 0; i < 90; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 250,
        y: canvas.height * 0.35 + (Math.random() - 0.5) * 100,
        vx: (Math.random() - 0.5) * 12,
        vy: Math.random() * -12 - 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 6,
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        alpha: 1
      });
    }

    let frameId: number;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let isAlive = false;
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.38;
        p.rotation += p.vRot;
        p.alpha -= 0.014;

        if (p.alpha > 0) {
          isAlive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      });

      if (isAlive) {
        frameId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    render();
  };

  const handleToggleNumber = (num: number) => {
    let updated: number[];
    if (selectedNumbers.includes(num)) {
      if (selectedNumbers.length <= 1) {
        toast.error('Pilih minimal 1 angka perkalian!');
        return;
      }
      updated = selectedNumbers.filter(n => n !== num);
    } else {
      updated = [...selectedNumbers, num].sort((a, b) => a - b);
    }
    setSelectedNumbers(updated);
    localStorage.setItem('pulau_angka_selected_numbers', JSON.stringify(updated));
  };

  const handleSelectPreset = (preset: 'all' | 'core' | 'basic' | 'square') => {
    let list: number[] = [];
    if (preset === 'all') list = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    if (preset === 'core') list = [3, 4, 6, 7, 8];
    if (preset === 'basic') list = [1, 2, 5, 10];
    if (preset === 'square') list = [2, 3, 4, 5, 6, 7, 8, 9];

    setSelectedNumbers(list);
    localStorage.setItem('pulau_angka_selected_numbers', JSON.stringify(list));
    toast.success(`Preset "${preset.toUpperCase()}" aktif!`);
  };

  const handleToggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    sfx.muted = !nextVal;
    localStorage.setItem('pulau_angka_muted', String(!nextVal));
    if (nextVal) sfx.tap();
  };

  // 2. Generate Pool Soal
  const generateQuestions = (nums: number[], count: number, customPairs?: [number, number][]): QuestionItem[] => {
    const list: QuestionItem[] = [];

    if (customPairs && customPairs.length > 0) {
      customPairs.forEach((p, idx) => {
        list.push({
          id: `q_custom_${idx}_${Date.now()}`,
          a: p[0],
          b: p[1],
          ans: p[0] * p[1],
          isCore: isCoreFact(p[0], p[1])
        });
      });
      return list;
    }

    const poolPairs: [number, number][] = [];
    for (const a of nums) {
      for (let b = 1; b <= 10; b++) {
        poolPairs.push([a, b]);
      }
    }

    const shuffled = [...poolPairs].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count);

    selected.forEach((p, idx) => {
      const flip = Math.random() > 0.5;
      const n1 = flip ? p[1] : p[0];
      const n2 = flip ? p[0] : p[1];
      list.push({
        id: `q_${idx}_${Date.now()}`,
        a: n1,
        b: n2,
        ans: n1 * n2,
        isCore: isCoreFact(n1, n2)
      });
    });

    return list;
  };

  // 3. Mulai Game / Sesi Latihan
  const startGame = (
    forcedNumbers?: number[],
    forcedMode?: 'timer' | 'count' | 'survival',
    forcedDuration?: number,
    customPairs?: [number, number][]
  ) => {
    const activeList = forcedNumbers || selectedNumbers;
    const mode = forcedMode || drillMode;
    const duration = forcedDuration !== undefined ? forcedDuration : drillDuration;

    // Mode survival menggunakan antrean soal tak terbatas (misal 100 soal)
    const count = mode === 'survival' ? 100 : mode === 'timer' ? 60 : customPairs ? customPairs.length : questionCountLimit;
    const qList = generateQuestions(activeList, count, customPairs);

    if (qList.length === 0) {
      toast.error('Pilih minimal satu angka perkalian.');
      return;
    }

    setQuestions(qList);
    setCurrentIdx(0);
    setCurrentInput('');
    setStreak(0);
    setMaxStreak(0);
    setCardFeedback('none');
    setShowTrick(false);
    setShowVisualProof(false);
    setIsProofFlipped(false);
    setShowCertificate(false);
    setGameState('playing');
    setActiveTab('bermain');
    setLives(3); // Reset 3 Hati untuk Survival

    const now = Date.now();
    setStartTime(now);
    setQuestionStartTime(now);
    setCurrentQuestionDuration(0);

    if (mode === 'timer') {
      setTimeLeft(duration);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            finishGame();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    sfx.tap();
  };

  // 4. Input Numpad / Keyboard
  const handleNumpadPress = (val: string) => {
    if (gameState !== 'playing') return;

    sfx.tap();
    if (val === 'DEL') {
      setCurrentInput(prev => prev.slice(0, -1));
    } else if (val === 'CLEAR') {
      setCurrentInput('');
    } else if (val === 'SKIP') {
      handleSkipQuestion();
    } else if (val === 'ENTER') {
      handleSubmitAnswer();
    } else {
      if (currentInput.length < 4) {
        const nextInput = currentInput + val;
        setCurrentInput(nextInput);
        const currentQ = questions[currentIdx];
        if (currentQ && nextInput === String(currentQ.ans)) {
          setTimeout(() => {
            handleSubmitAnswer(nextInput);
          }, 110);
        }
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;

      if (e.key >= '0' && e.key <= '9') {
        handleNumpadPress(e.key);
      } else if (e.key === 'Backspace') {
        handleNumpadPress('DEL');
      } else if (e.key === 'Enter') {
        handleNumpadPress('ENTER');
      } else if (e.key.toLowerCase() === 's' || e.key === ' ') {
        handleNumpadPress('SKIP');
      } else if (e.key.toLowerCase() === 'h' || e.key.toLowerCase() === 'j') {
        setShowTrick(prev => !prev);
      } else if (e.key.toLowerCase() === 'b') {
        setShowVisualProof(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, currentInput, currentIdx, questions]);

  // 5. Submit Jawaban
  const handleSubmitAnswer = (overrideInput?: string) => {
    if (gameState !== 'playing') return;
    const inputVal = overrideInput !== undefined ? overrideInput : currentInput;
    if (!inputVal) return;

    const currentQ = questions[currentIdx];
    if (!currentQ) return;

    const userNum = parseInt(inputVal, 10);
    const isCorrect = userNum === currentQ.ans;
    const timeSpent = Date.now() - questionStartTime;

    if (isCorrect) {
      setCardFeedback('correct');
      const newStreak = streak + 1;
      setStreak(newStreak);
      if (newStreak > maxStreak) setMaxStreak(newStreak);

      if (newStreak > 0 && newStreak % 5 === 0) {
        sfx.streak(newStreak);
        launchConfetti();
        toast.success(`🔥 KOMBO ${newStreak}x BERUNTUN! LUAR BIASA!`);
      } else {
        sfx.ok();
      }
    } else {
      setCardFeedback('wrong');
      setStreak(0);

      // Logika Pengurangan Nyawa di Mode Survival
      if (drillMode === 'survival') {
        sfx.heartBreak();
        const nextLives = lives - 1;
        setLives(nextLives);
        if (nextLives <= 0) {
          toast.error('💔 Nyawa Habis! Permainan Berakhir!');
          finishGame(undefined, true);
          return;
        } else {
          toast.error(`💔 Jawaban kurang tepat! Sisa nyawa: ${nextLives} hati`);
        }
      } else {
        sfx.no();
      }
    }

    const updatedQuestions = [...questions];
    updatedQuestions[currentIdx] = {
      ...currentQ,
      userAns: userNum,
      isCorrect,
      timeSpentMs: timeSpent,
      isSkipped: false
    };

    if (!isCorrect && drillMode !== 'survival') {
      updatedQuestions.push({
        ...currentQ,
        id: `repeat_${currentQ.id}_${Date.now()}`,
        userAns: undefined,
        isCorrect: undefined
      });
    }

    setQuestions(updatedQuestions);
    updateMatrixScore(currentQ.a, currentQ.b, isCorrect, timeSpent);

    setTimeout(() => {
      setCardFeedback('none');
      setCurrentInput('');
      setShowTrick(false);
      setShowVisualProof(false);
      setIsProofFlipped(false);
      const nextIndex = currentIdx + 1;

      if (drillMode === 'count') {
        if (nextIndex >= updatedQuestions.length || (nextIndex >= questionCountLimit && isCorrect)) {
          finishGame(updatedQuestions);
        } else {
          setCurrentIdx(nextIndex);
          setQuestionStartTime(Date.now());
        }
      } else if (drillMode === 'timer') {
        if (nextIndex >= updatedQuestions.length) {
          finishGame(updatedQuestions);
        } else {
          setCurrentIdx(nextIndex);
          setQuestionStartTime(Date.now());
        }
      } else {
        // Mode Survival: Lanjut terus sampai nyawa habis
        if (nextIndex >= updatedQuestions.length) {
          finishGame(updatedQuestions);
        } else {
          setCurrentIdx(nextIndex);
          setQuestionStartTime(Date.now());
        }
      }
    }, 280);
  };

  // 6. Lewati Soal
  const handleSkipQuestion = () => {
    if (gameState !== 'playing') return;
    const currentQ = questions[currentIdx];
    if (!currentQ) return;

    if (drillMode === 'survival') {
      sfx.heartBreak();
      const nextLives = lives - 1;
      setLives(nextLives);
      if (nextLives <= 0) {
        toast.error('💔 Nyawa Habis! Permainan Berakhir!');
        finishGame(undefined, true);
        return;
      }
    } else {
      sfx.no();
    }

    const timeSpent = Date.now() - questionStartTime;
    const updated = [...questions];
    updated[currentIdx] = {
      ...currentQ,
      isSkipped: true,
      isCorrect: false,
      timeSpentMs: timeSpent
    };

    if (drillMode !== 'survival') {
      updated.push({
        ...currentQ,
        id: `skipped_${currentQ.id}_${Date.now()}`,
        userAns: undefined,
        isCorrect: undefined
      });
    }

    setQuestions(updated);
    setStreak(0);
    setCurrentInput('');
    setShowTrick(false);
    setShowVisualProof(false);
    setIsProofFlipped(false);
    setCurrentIdx(prev => prev + 1);
    setQuestionStartTime(Date.now());
  };

  // 7. Update Status Matriks 10x10
  const updateMatrixScore = (a: number, b: number, isCorrect: boolean, timeMs: number) => {
    const key = `${Math.min(a, b)}x${Math.max(a, b)}`;
    setMatrixData(prev => {
      const existing = prev[key] || { attempts: 0, correct: 0, fastestMs: 99999, lastStatus: 'none' };
      const newAttempts = existing.attempts + 1;
      const newCorrect = isCorrect ? existing.correct + 1 : existing.correct;
      const newFastest = isCorrect ? Math.min(existing.fastestMs, timeMs) : existing.fastestMs;

      let status: 'none' | 'slow' | 'master' | 'learning' = 'learning';
      if (isCorrect && timeMs <= 3000 && newCorrect >= 2) {
        status = 'master';
      } else if (isCorrect) {
        status = 'slow';
      }

      const nextData = {
        ...prev,
        [key]: {
          attempts: newAttempts,
          correct: newCorrect,
          fastestMs: newFastest,
          lastStatus: status
        }
      };
      localStorage.setItem('pulau_angka_matrix', JSON.stringify(nextData));
      return nextData;
    });
  };

  // 8. Akhiri Game & Hitung Rekap Nilai
  const finishGame = (finalQuestions?: QuestionItem[], isSurvivalOver?: boolean) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (questionLiveTimerRef.current) clearInterval(questionLiveTimerRef.current);
    const qs = finalQuestions || questions;

    const answered = qs.filter(q => q.isCorrect !== undefined || q.isSkipped);
    const correctCount = qs.filter(q => q.isCorrect === true).length;
    const wrongCount = qs.filter(q => q.isCorrect === false && !q.isSkipped).length;
    const skippedCount = qs.filter(q => q.isSkipped === true).length;

    const totalAnswered = answered.length || 1;
    const accuracy = Math.round((correctCount / totalAnswered) * 100);

    const totalTime = answered.reduce((acc, q) => acc + (q.timeSpentMs || 0), 0);
    const avgTimeSec = answered.length > 0 ? Number((totalTime / answered.length / 1000).toFixed(1)) : 0;
    const fastCount = answered.filter(q => q.isCorrect && (q.timeSpentMs || 0) <= 3000).length;

    let stars = 1;
    let title = '🌱 Penjelajah Berbakat';
    if (drillMode === 'survival') {
      if (correctCount >= 25) {
        stars = 3;
        title = '🛡️ Legenda Survival Abadi';
      } else if (correctCount >= 15) {
        stars = 2;
        title = '⚔️ Penyintas Tangguh Pulau';
      } else {
        stars = 1;
        title = '🗡️ Petualang Survival Pemula';
      }
    } else {
      if (accuracy >= 90 && avgTimeSec <= 4.0) {
        stars = 3;
        title = accuracy === 100 ? '👑 Kaisar Pulau Angka (Dewa Hitung!)' : '⚡ Penakluk Makhluk Bandel';
      } else if (accuracy >= 70) {
        stars = 2;
        title = '🏹 Ksatria Aritmatika Tangguh';
      }
    }

    const score = Math.max(
      0,
      correctCount * 100 - wrongCount * 25 + Math.round((10 - Math.min(avgTimeSec, 10)) * 10) + fastCount * 15
    );

    const failedQuestions = answered.filter(q => !q.isCorrect);

    const result = {
      totalQuestions: answered.length,
      correctCount,
      wrongCount,
      skippedCount,
      accuracy,
      avgTimeSec,
      score,
      stars,
      title,
      fastCount,
      reviewItems: answered,
      failedQuestions,
      isSurvivalOver
    };

    setLastResult(result);
    setGameState('result');
    sfx.win();
    launchConfetti();

    const historyItem: ScoreHistoryItem = {
      id: `hist_${Date.now()}`,
      playerName,
      date: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      timestamp: Date.now(),
      mode:
        drillMode === 'survival'
          ? 'Survival 3 Hati ❤️'
          : drillMode === 'timer'
          ? `Tes Kilat ${drillDuration}d`
          : `Target ${questionCountLimit} Soal`,
      selectedNumbers: [...selectedNumbers],
      totalQuestions: answered.length,
      correctCount,
      wrongCount,
      skippedCount,
      accuracy,
      avgTimeSec,
      score,
      stars,
      title
    };

    const nextHistory = [historyItem, ...scoreHistory.slice(0, 49)];
    setScoreHistory(nextHistory);
    localStorage.setItem('pulau_angka_history', JSON.stringify(nextHistory));
  };

  const handleRemedialFailed = () => {
    if (!lastResult || lastResult.failedQuestions.length === 0) return;
    const pairs: [number, number][] = lastResult.failedQuestions.map(q => [q.a, q.b]);
    startGame(selectedNumbers, 'count', 0, pairs);
    toast.success(`Memulai Remedial untuk ${pairs.length} soal yang tadi salah!`);
  };

  const handleShareResult = () => {
    if (!lastResult) return;
    const text =
      `🎉 *HASIL LATIHAN PULAU ANGKA*\n` +
      `👤 Nama: ${playerName}\n` +
      `🏆 Gelar: ${lastResult.title}\n` +
      `⭐ Rating: ${'⭐'.repeat(lastResult.stars)}\n` +
      `📊 Skor: ${lastResult.score} Poin\n` +
      `🎯 Akurasi: ${lastResult.accuracy}% (${lastResult.correctCount}/${lastResult.totalQuestions} Benar)\n` +
      `⚡ Waktu Rata-rata: ${lastResult.avgTimeSec} detik/soal\n` +
      `🚀 Kilat <3s: ${lastResult.fastCount} soal\n\n` +
      `Latih kecepatan perkalianmu di Portalkeu - Pulau Angka!`;

    navigator.clipboard.writeText(text);
    toast.success('Rangkuman nilai berhasil disalin ke clipboard! Siap dibagikan ke WhatsApp.');
  };

  const handleResetHistory = () => {
    if (window.confirm('Yakin ingin menghapus seluruh riwayat histori nilai latihan?')) {
      setScoreHistory([]);
      localStorage.removeItem('pulau_angka_history');
      toast.success('Riwayat nilai berhasil dibersihkan.');
    }
  };

  // Statistik Keseluruhan
  const statsOverview = useMemo(() => {
    if (scoreHistory.length === 0) return null;
    const totalSessions = scoreHistory.length;
    const totalQuestions = scoreHistory.reduce((a, b) => a + b.totalQuestions, 0);
    const totalCorrect = scoreHistory.reduce((a, b) => a + b.correctCount, 0);
    const avgAccuracy = Math.round((totalCorrect / (totalQuestions || 1)) * 100);
    const highestScore = Math.max(...scoreHistory.map(h => h.score));
    const fastestAvg = Math.min(...scoreHistory.map(h => h.avgTimeSec));

    return { totalSessions, totalQuestions, totalCorrect, avgAccuracy, highestScore, fastestAvg };
  }, [scoreHistory]);

  // Statistik Koleksi Ensiklopedia (Bestiary)
  const bestiaryStats = useMemo(() => {
    const allUniquePairs: Array<{ a: number; b: number; key: string; isCore: boolean }> = [];
    for (let a = 1; a <= 10; a++) {
      for (let b = a; b <= 10; b++) {
        allUniquePairs.push({
          a,
          b,
          key: `${a}x${b}`,
          isCore: isCoreFact(a, b)
        });
      }
    }

    let goldCount = 0;
    let adultCount = 0;
    let hatchCount = 0;
    let eggCount = 0;

    allUniquePairs.forEach(p => {
      const data = matrixData[p.key];
      if (data && data.lastStatus === 'master') goldCount++;
      else if (data && data.lastStatus === 'slow') adultCount++;
      else if (data && data.attempts > 0) hatchCount++;
      else eggCount++;
    });

    const hatchedTotal = goldCount + adultCount + hatchCount;
    const totalSpecies = allUniquePairs.length; // 55 Pasangan Unik

    return { allUniquePairs, goldCount, adultCount, hatchCount, eggCount, hatchedTotal, totalSpecies };
  }, [matrixData]);

  const currentQuestion = questions[currentIdx];

  // Visual Proof Grid Helper (Area Model)
  const proofRows = isProofFlipped && currentQuestion ? currentQuestion.b : currentQuestion?.a || 1;
  const proofCols = isProofFlipped && currentQuestion ? currentQuestion.a : currentQuestion?.b || 1;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-400 via-sky-200 to-amber-100 text-slate-800 flex flex-col font-sans select-none pb-12 relative overflow-hidden">
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-50" />

      {/* ======================================================== */}
      {/* 1. NAVBAR & HEADER PULAU ANGKA */}
      {/* ======================================================== */}
      <header className="bg-white/85 backdrop-blur-md sticky top-0 z-40 border-b border-sky-200 shadow-sm px-4 py-3 print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
                <Compass className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-orange-600 via-amber-600 to-teal-600 bg-clip-text text-transparent">
                    Pulau Angka
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-300">
                    Petualangan Matematika
                  </span>
                </div>
                {/* Nama Petualang Cepat Edit */}
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  <User className="w-3 h-3 text-slate-400" />
                  {isEditingName ? (
                    <input
                      type="text"
                      defaultValue={playerName}
                      onBlur={e => handleSaveName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSaveName((e.target as any).value)}
                      autoFocus
                      className="text-xs px-1.5 py-0.5 rounded border border-orange-400 font-bold text-orange-700 bg-orange-50 w-28 focus:outline-none"
                    />
                  ) : (
                    <span
                      onClick={() => setIsEditingName(true)}
                      className="font-bold text-slate-700 hover:text-orange-600 cursor-pointer underline decoration-dotted"
                      title="Klik untuk mengganti nama pemain"
                    >
                      {playerName}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </div>

          {/* Navigasi Tab */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => {
                setActiveTab('bermain');
                sfx.tap();
              }}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all ${
                activeTab === 'bermain'
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/30'
                  : 'bg-white/70 text-slate-600 hover:bg-orange-50'
              }`}
            >
              <Play className="w-4 h-4" />
              <span>Main</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('bestiary');
                sfx.tap();
              }}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all relative ${
                activeTab === 'bestiary'
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                  : 'bg-white/70 text-slate-600 hover:bg-amber-50'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Ensiklopedia</span>
              <span className="sm:hidden">Koleksi</span>
              <span className="text-[10px] px-1 rounded-full bg-white/30 font-black">
                {bestiaryStats.hatchedTotal}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('matrix');
                sfx.tap();
              }}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all ${
                activeTab === 'matrix'
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                  : 'bg-white/70 text-slate-600 hover:bg-teal-50'
              }`}
            >
              <Target className="w-4 h-4" />
              <span className="hidden sm:inline">Peta 10×10</span>
              <span className="sm:hidden">Peta</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('histori');
                sfx.tap();
              }}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all relative ${
                activeTab === 'histori'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : 'bg-white/70 text-slate-600 hover:bg-purple-50'
              }`}
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">Histori Nilai</span>
              <span className="sm:hidden">Nilai</span>
              {scoreHistory.length > 0 && <span className="w-2 h-2 rounded-full bg-pink-500 absolute -top-0.5 -right-0.5" />}
            </button>

            <button
              onClick={handleToggleSound}
              className={`p-2 rounded-xl border transition-all ${
                soundEnabled ? 'bg-emerald-50 text-emerald-600 border-emerald-300' : 'bg-slate-100 text-slate-400 border-slate-300'
              }`}
              title={soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. BODY KONTEN */}
      {/* ======================================================== */}
      <main className="max-w-4xl mx-auto w-full px-4 pt-6 flex-1 flex flex-col">
        {/* ======================================== */}
        {/* TAB 1: MODE BERMAIN / ARENA LATIHAN     */}
        {/* ======================================== */}
        {activeTab === 'bermain' && (
          <div className="flex-1 flex flex-col">
            {/* KONDISI A: LOBI / PILIH LEVEL & ATUR SOAL */}
            {gameState === 'idle' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Hero Banner Inspiratif */}
                <div className="relative rounded-3xl bg-gradient-to-r from-sky-500 via-indigo-600 to-purple-600 p-6 sm:p-8 text-white shadow-xl overflow-hidden">
                  <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-20 pointer-events-none flex items-center justify-center">
                    <CreatureAvatar seed={7} size={220} stage="gold" hasStreakAura={true} />
                  </div>
                  <div className="relative z-10 max-w-xl">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-3 border border-white/20">
                      <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                      <span>Hai {playerName}, siap menaklukkan 15 Makhluk Bandel?</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black leading-tight tracking-tight mb-2">
                      Taklukkan <span className="text-amber-300">Makhluk Bandel</span> Perkalian!
                    </h1>
                    <p className="text-sky-100 text-sm sm:text-base leading-relaxed mb-6">
                      Latih kecepatan respon dalam 3 detik, kuasai pembuktian visual, dan koleksi 100 makhluk angka sampai meraih Mahkota Emas.
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => startGame()}
                        className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-base shadow-lg shadow-amber-400/40 flex items-center gap-2 transform active:scale-95 transition-all"
                      >
                        <Play className="w-5 h-5 fill-slate-900" />
                        <span>Mulai Latihan Standar</span>
                      </button>

                      {/* Tombol Spesial: Mode Survival 3 Hati */}
                      <button
                        onClick={() => startGame([3, 4, 6, 7, 8], 'survival')}
                        className="px-5 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 text-white font-black text-sm shadow-lg shadow-rose-500/30 flex items-center gap-2 transform active:scale-95 transition-all border border-rose-300"
                      >
                        <Heart className="w-4 h-4 fill-white animate-pulse" />
                        <span>Mode Survival (3 Hati) 🔥</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Zona 4 Level Pulau */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <Compass className="w-5 h-5 text-orange-500" />
                      <span>Pilih Zona Pulau Latihan</span>
                    </h2>
                    <span className="text-xs text-slate-500 font-medium">Bisa pilih bebas sesuai target</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Level 1: Pantai Pemula */}
                    <div
                      onClick={() => startGame([1, 2, 5, 10], 'count', 10)}
                      className="group cursor-pointer bg-white rounded-2xl p-5 border-2 border-emerald-200 hover:border-emerald-400 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 relative overflow-hidden"
                    >
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-xl mb-3 group-hover:scale-110 transition-transform">
                        🏝️
                      </div>
                      <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">Zona 1</div>
                      <h3 className="font-extrabold text-slate-800 text-base mb-1">Pantai Pemula</h3>
                      <p className="text-xs text-slate-500 mb-3">Perkalian 1, 2, 5, dan 10 yang super gampang.</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-semibold text-emerald-600">
                        <span>10 Soal</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>

                    {/* Level 2: Lembah Kembar */}
                    <div
                      onClick={() => startGame([2, 3, 4, 5, 6, 7, 8, 9], 'count', 10)}
                      className="group cursor-pointer bg-white rounded-2xl p-5 border-2 border-sky-200 hover:border-sky-400 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 relative overflow-hidden"
                    >
                      <div className="w-12 h-12 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-black text-xl mb-3 group-hover:scale-110 transition-transform">
                        ⛰️
                      </div>
                      <div className="text-xs font-bold text-sky-600 uppercase tracking-wider mb-1">Zona 2</div>
                      <h3 className="font-extrabold text-slate-800 text-base mb-1">Lembah Kuadrat</h3>
                      <p className="text-xs text-slate-500 mb-3">Angka kembar: 3×3, 4×4, 6×6, 7×7, 8×8, 9×9.</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-semibold text-sky-600">
                        <span>10 Soal</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>

                    {/* Level 3: Gunung Makhluk Bandel */}
                    <div
                      onClick={() => startGame([3, 4, 6, 7, 8], 'count', 15)}
                      className="group cursor-pointer bg-white rounded-2xl p-5 border-2 border-orange-300 hover:border-orange-500 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 relative overflow-hidden bg-gradient-to-b from-white to-orange-50/30"
                    >
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold">
                        Fokus Inti 🔥
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-black text-xl mb-3 group-hover:scale-110 transition-transform">
                        🌋
                      </div>
                      <div className="text-xs font-bold text-orange-600 uppercase tracking-wider mb-1">Zona 3</div>
                      <h3 className="font-extrabold text-slate-800 text-base mb-1">Makhluk Bandel</h3>
                      <p className="text-xs text-slate-500 mb-3">15 Fakta tersulit: 6×7, 7×8, 8×9, 4×7, 6×8...</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-semibold text-orange-600">
                        <span>15 Soal</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>

                    {/* Level 4: Kuil Master */}
                    <div
                      onClick={() => startGame([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'timer', 60)}
                      className="group cursor-pointer bg-white rounded-2xl p-5 border-2 border-purple-200 hover:border-purple-400 shadow-sm hover:shadow-md transition-all hover:-translate-y-1 relative overflow-hidden"
                    >
                      <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black text-xl mb-3 group-hover:scale-110 transition-transform">
                        👑
                      </div>
                      <div className="text-xs font-bold text-purple-600 uppercase tracking-wider mb-1">Zona 4</div>
                      <h3 className="font-extrabold text-slate-800 text-base mb-1">Kuil Master</h3>
                      <p className="text-xs text-slate-500 mb-3">Ujian Kecepatan 60 Detik dari semua angka 1–10.</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-semibold text-purple-600">
                        <span>Kilat 60 Detik</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Kustomisasi & Pilihan Soal Disimpan */}
                <div className="bg-white rounded-3xl p-6 border border-sky-100 shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                        <Settings className="w-4 h-4 text-sky-600" />
                        <span>Kustomisasi Angka Perkalian (Tersimpan Otomatis)</span>
                      </h3>
                      <p className="text-xs text-slate-500">Pilih angka tabel perkalian yang ingin kamu latih hari ini</p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-400">Preset:</span>
                      <button
                        onClick={() => handleSelectPreset('all')}
                        className="px-2 py-1 text-xs rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                      >
                        Semua (1-10)
                      </button>
                      <button
                        onClick={() => handleSelectPreset('core')}
                        className="px-2 py-1 text-xs rounded-lg bg-orange-100 hover:bg-orange-200 font-semibold text-orange-700"
                      >
                        Bandel (3,4,6,7,8)
                      </button>
                      <button
                        onClick={() => handleSelectPreset('basic')}
                        className="px-2 py-1 text-xs rounded-lg bg-emerald-100 hover:bg-emerald-200 font-semibold text-emerald-700"
                      >
                        Mudah (1,2,5,10)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 mb-5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => {
                      const isSelected = selectedNumbers.includes(num);
                      const isCore = CORE_NUMBERS.includes(num);
                      return (
                        <button
                          key={num}
                          onClick={() => handleToggleNumber(num)}
                          className={`py-3 rounded-2xl font-black text-base flex flex-col items-center justify-center gap-1 border-2 transition-all transform active:scale-95 ${
                            isSelected
                              ? isCore
                                ? 'bg-orange-500 border-orange-600 text-white shadow-md shadow-orange-500/20'
                                : 'bg-teal-500 border-teal-600 text-white shadow-md shadow-teal-500/20'
                              : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          <span>×{num}</span>
                          {isCore && (
                            <span
                              className={`text-[9px] font-bold px-1 rounded ${
                                isSelected ? 'bg-orange-700 text-white' : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              Inti
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3 Mode Tantangan: Soal, Timer, Survival */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80">
                      <label className="block text-xs font-bold text-slate-700 mb-2">Mode Tantangan:</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          onClick={() => {
                            setDrillMode('count');
                            localStorage.setItem('pulau_angka_mode', 'count');
                          }}
                          className={`py-2 px-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-all ${
                            drillMode === 'count'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          <Target className="w-3.5 h-3.5" />
                          <span>Target Soal</span>
                        </button>

                        <button
                          onClick={() => {
                            setDrillMode('timer');
                            localStorage.setItem('pulau_angka_mode', 'timer');
                          }}
                          className={`py-2 px-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-all ${
                            drillMode === 'timer'
                              ? 'bg-amber-500 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Kilat Timer</span>
                        </button>

                        <button
                          onClick={() => {
                            setDrillMode('survival');
                            localStorage.setItem('pulau_angka_mode', 'survival');
                          }}
                          className={`py-2 px-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-all ${
                            drillMode === 'survival'
                              ? 'bg-rose-500 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          <Heart className="w-3.5 h-3.5 fill-current" />
                          <span>Survival ❤️</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 flex items-center">
                      {drillMode === 'count' ? (
                        <div className="w-full">
                          <label className="block text-xs font-bold text-slate-700 mb-2">Jumlah Soal per Sesi:</label>
                          <div className="flex gap-2">
                            {[10, 15, 20, 30].map(cnt => (
                              <button
                                key={cnt}
                                onClick={() => {
                                  setQuestionCountLimit(cnt);
                                  localStorage.setItem('pulau_angka_qcount', String(cnt));
                                }}
                                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                                  questionCountLimit === cnt
                                    ? 'bg-sky-600 text-white shadow-sm'
                                    : 'bg-white text-slate-600 border border-slate-200'
                                }`}
                              >
                                {cnt} Soal
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : drillMode === 'timer' ? (
                        <div className="w-full">
                          <label className="block text-xs font-bold text-slate-700 mb-2">Durasi Waktu Timer:</label>
                          <div className="flex gap-2">
                            {[15, 30, 45, 60].map(sec => (
                              <button
                                key={sec}
                                onClick={() => {
                                  setDrillDuration(sec);
                                  localStorage.setItem('pulau_angka_duration', String(sec));
                                }}
                                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                                  drillDuration === sec
                                    ? 'bg-amber-500 text-white shadow-sm'
                                    : 'bg-white text-slate-600 border border-slate-200'
                                }`}
                              >
                                {sec} Detik
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="w-full">
                          <div className="text-xs font-bold text-rose-700 flex items-center gap-1.5 mb-1">
                            <Heart className="w-4 h-4 fill-rose-500 text-rose-500 animate-bounce" />
                            <span>Aturan Mode Survival:</span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Kamu punya <b>3 Hati (❤️❤️❤️)</b>. Mainkan sebanyak-banyaknya soal tanpa batas! Setiap jawaban salah atau dilewati mengurangi 1 hati.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* KONDISI B: SEDANG BERMAIN / DRILL KUIS */}
            {gameState === 'playing' && currentQuestion && (
              <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto w-full py-2 animate-in zoom-in-95 duration-200">
                {/* Status Bar Atas */}
                <div className="w-full bg-white/85 backdrop-blur-md rounded-2xl p-3 border border-sky-200 shadow-sm flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Tampilan Mode Survival / Timer / Count */}
                    {drillMode === 'survival' ? (
                      <div className="flex items-center gap-1 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-sm font-extrabold text-rose-700">
                        <span>Nyawa:</span>
                        <div className="flex items-center gap-0.5 ml-1">
                          {[1, 2, 3].map(h => (
                            <Heart
                              key={h}
                              className={`w-4 h-4 transition-transform ${
                                h <= lives ? 'text-rose-500 fill-rose-500 scale-110' : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    ) : drillMode === 'timer' ? (
                      <div
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-xl font-extrabold text-xs sm:text-sm border transition-all ${
                          timeLeft <= 5 ? 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse' : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}
                      >
                        <Clock className="w-4 h-4 text-amber-600 animate-spin" style={{ animationDuration: '4s' }} />
                        <span>{timeLeft} detik</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-100 text-sky-800 font-extrabold text-xs sm:text-sm border border-sky-300">
                        <BookOpen className="w-4 h-4 text-sky-600" />
                        <span>
                          Soal {currentIdx + 1} / {questions.length}
                        </span>
                      </div>
                    )}

                    {/* Streak Combo */}
                    {streak >= 2 && (
                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-xs animate-bounce shadow-md shadow-orange-500/20">
                        <Flame className="w-4 h-4 fill-white animate-pulse" />
                        <span>{streak}x Combo!</span>
                      </div>
                    )}

                    {/* Live Reaction Counter */}
                    <div
                      className={`hidden sm:flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                        currentQuestionDuration <= 3.0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}
                    >
                      <Zap className="w-3 h-3 text-amber-500" />
                      <span>{currentQuestionDuration}s</span>
                      {currentQuestionDuration <= 3.0 && (
                        <span className="text-[9px] font-black uppercase text-emerald-600">Kilat</span>
                      )}
                    </div>
                  </div>

                  {/* Tombol Bukti Titik, Jurus & Batal */}
                  <div className="flex items-center gap-1.5">
                    {/* Tombol Pembuktian Visual Titik */}
                    <button
                      onClick={() => setShowVisualProof(prev => !prev)}
                      className={`text-xs font-bold px-2.5 py-1 rounded-xl border flex items-center gap-1 transition-all ${
                        showVisualProof
                          ? 'bg-teal-500 text-white border-teal-600 shadow-sm'
                          : 'bg-white text-teal-700 border-teal-200 hover:bg-teal-50'
                      }`}
                      title="Lihat bukti visual kisi titik / balok matematika"
                    >
                      <Grid className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Bukti Titik</span>
                    </button>

                    {/* Tombol Jurus Kilat */}
                    <button
                      onClick={() => setShowTrick(prev => !prev)}
                      className={`text-xs font-bold px-2.5 py-1 rounded-xl border flex items-center gap-1 transition-all ${
                        showTrick ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-sm' : 'bg-white text-amber-600 border-amber-200 hover:bg-amber-50'
                      }`}
                      title="Lihat tips / jurus rahasia menghitung cepat"
                    >
                      <Lightbulb className="w-3.5 h-3.5 fill-amber-400 text-amber-600" />
                      <span className="hidden sm:inline">Jurus</span>
                    </button>

                    <button
                      onClick={() => {
                        if (window.confirm('Keluar dari sesi latihan sekarang?')) {
                          if (timerRef.current) clearInterval(timerRef.current);
                          setGameState('idle');
                        }
                      }}
                      className="text-xs font-bold text-slate-400 hover:text-rose-600 px-2 py-1 rounded-lg hover:bg-rose-50 transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                </div>

                {/* Progress Bar (Jika Mode Timer) */}
                {drillMode === 'timer' && (
                  <div className="w-full h-2.5 bg-slate-200/80 rounded-full mb-4 overflow-hidden shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-all duration-1000 ease-linear rounded-full"
                      style={{ width: `${Math.min(100, (timeLeft / drillDuration) * 100)}%` }}
                    />
                  </div>
                )}

                {/* Pop-up Balon Jurus Kilat */}
                {showTrick && (
                  <div className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white rounded-2xl p-3.5 shadow-lg mb-3 animate-in slide-in-from-top-2 duration-200 flex items-start gap-2.5 text-xs font-bold">
                    <Sparkles className="w-5 h-5 text-yellow-200 flex-shrink-0 mt-0.5 animate-spin" style={{ animationDuration: '4s' }} />
                    <div className="flex-1">
                      <div className="text-yellow-100 uppercase tracking-wider text-[10px] font-black mb-0.5">Jurus Kilat:</div>
                      <div>{getMnemonicTrick(currentQuestion.a, currentQuestion.b)}</div>
                    </div>
                  </div>
                )}

                {/* MODAL / PANEL PEMBUKTIAN VISUAL (AREA MODEL & SIFAT KOMUTATIF) */}
                {showVisualProof && (
                  <div className="w-full bg-white rounded-3xl p-4 sm:p-5 border-2 border-teal-300 shadow-xl mb-4 animate-in zoom-in-95 duration-200">
                    <div className="flex items-center justify-between pb-2 mb-3 border-b border-teal-100">
                      <div className="flex items-center gap-2">
                        <Grid className="w-4 h-4 text-teal-600" />
                        <span className="font-extrabold text-xs sm:text-sm text-teal-900">
                          Pembuktian Visual: {proofRows} Baris × {proofCols} Kolom = {proofRows * proofCols} Titik
                        </span>
                      </div>
                      <button
                        onClick={() => setIsProofFlipped(prev => !prev)}
                        className="px-2.5 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-bold border border-teal-200 flex items-center gap-1 transition-all"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Putar Kartu (Komutatif)</span>
                      </button>
                    </div>

                    {/* Kisi Titik / Balok Interaktif */}
                    <div className="flex flex-col items-center justify-center p-3 bg-teal-50/50 rounded-2xl border border-teal-100">
                      <div
                        className="grid gap-1.5 sm:gap-2 p-2 max-w-full overflow-x-auto"
                        style={{ gridTemplateColumns: `repeat(${proofCols}, minmax(0, 1fr))` }}
                      >
                        {Array.from({ length: proofRows * proofCols }).map((_, idx) => (
                          <div
                            key={idx}
                            className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-teal-500 hover:bg-teal-400 shadow-sm border border-teal-600 flex items-center justify-center text-[9px] text-white font-extrabold transform hover:scale-125 transition-transform cursor-pointer"
                            title={`Titik ke-${idx + 1}`}
                          >
                            •
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-teal-800 font-semibold mt-2 text-center">
                        💡 Lihat! {proofRows} baris berisi masing-masing {proofCols} titik. Jika dijumlahkan semuanya sama dengan <b>{proofRows * proofCols}</b>!
                      </p>
                    </div>
                  </div>
                )}

                {/* KARTU SOAL UTAMA & MAKHLUK */}
                <div
                  className={`w-full bg-white rounded-3xl p-6 sm:p-8 border-4 shadow-xl flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden ${
                    cardFeedback === 'correct'
                      ? 'border-emerald-400 bg-emerald-50/50 scale-105'
                      : cardFeedback === 'wrong'
                      ? 'border-rose-400 bg-rose-50/50 animate-shake'
                      : 'border-sky-300'
                  }`}
                >
                  <div className="mb-2">
                    <CreatureAvatar
                      seed={currentQuestion.a * 10 + currentQuestion.b}
                      stage={currentQuestion.isCore ? 'adult' : 'hatch'}
                      expression={cardFeedback === 'correct' ? 'happy' : cardFeedback === 'wrong' ? 'oops' : 'normal'}
                      size={95}
                      hasStreakAura={streak >= 3}
                    />
                  </div>

                  {currentQuestion.isCore ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-extrabold text-[11px] mb-2 border border-orange-300 shadow-sm">
                      <Flame className="w-3.5 h-3.5 text-orange-600 fill-orange-500" />
                      Makhluk Bandel!
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-400 mb-2">Perkalian Dasar</span>
                  )}

                  <div className="flex items-center justify-center gap-3 sm:gap-4 font-black text-4xl sm:text-6xl text-slate-800 tracking-tight my-2">
                    <span>{currentQuestion.a}</span>
                    <span className="text-orange-500">×</span>
                    <span>{currentQuestion.b}</span>
                    <span className="text-slate-400">=</span>
                    <div className="min-w-[85px] sm:min-w-[115px] h-14 sm:h-20 px-3 rounded-2xl bg-slate-100 border-2 border-slate-300 flex items-center justify-center text-teal-600 font-extrabold shadow-inner">
                      {currentInput || <span className="text-slate-300 animate-pulse">?</span>}
                    </div>
                  </div>

                  <div className="h-6 flex items-center justify-center text-xs font-bold mt-1">
                    {cardFeedback === 'correct' && (
                      <span className="text-emerald-600 flex items-center gap-1 animate-in zoom-in-50">
                        <CheckCircle2 className="w-4 h-4" /> Benar! Hebat Sekali!
                      </span>
                    )}
                    {cardFeedback === 'wrong' && (
                      <span className="text-rose-600 flex items-center gap-1 animate-in zoom-in-50">
                        <XCircle className="w-4 h-4" /> Kuncinya: {currentQuestion.ans}
                      </span>
                    )}
                  </div>
                </div>

                {/* NUMPAD 3D ARCADE VIRTUAL */}
                <div className="w-full max-w-sm grid grid-cols-3 gap-2 sm:gap-3 mt-5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'SKIP', '0', 'DEL'].map(btn => {
                    const isSkip = btn === 'SKIP';
                    const isDel = btn === 'DEL';
                    return (
                      <button
                        key={btn}
                        onClick={() => handleNumpadPress(btn)}
                        className={`h-12 sm:h-14 rounded-2xl font-black text-lg sm:text-xl flex items-center justify-center transition-all select-none ${
                          isSkip
                            ? 'bg-slate-200 text-slate-700 shadow-[0_4px_0_#94a3b8] active:shadow-none active:translate-y-1 hover:bg-slate-300 text-xs font-bold'
                            : isDel
                            ? 'bg-rose-100 text-rose-700 shadow-[0_4px_0_#f43f5e] active:shadow-none active:translate-y-1 hover:bg-rose-200 text-sm font-bold'
                            : 'bg-white text-slate-800 shadow-[0_4px_0_#bae6fd] active:shadow-none active:translate-y-1 hover:bg-sky-50 border border-sky-100'
                        }`}
                      >
                        {isSkip ? 'Lewati' : isDel ? 'Hapus' : btn}
                      </button>
                    );
                  })}
                </div>

                <p className="text-[11px] text-slate-500 font-medium mt-3 hidden sm:block">
                  Ketik keyboard • <b>Spasi/S</b> = Lewati • <b>H</b> = Jurus • <b>B</b> = Bukti Titik
                </p>
              </div>
            )}

            {/* KONDISI C: HASIL AKHIR & RAPOR NILAI DIGITAL */}
            {gameState === 'result' && lastResult && (
              <div className="max-w-2xl mx-auto w-full bg-white rounded-3xl p-6 sm:p-8 border-2 border-sky-200 shadow-xl space-y-6 animate-in zoom-in-95 duration-300">
                <div className="text-center space-y-2">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    {[1, 2, 3].map(s => (
                      <Star
                        key={s}
                        className={`w-11 h-11 transition-all duration-500 ${
                          s <= lastResult.stars
                            ? 'text-amber-400 fill-amber-400 scale-110 drop-shadow-md animate-bounce'
                            : 'text-slate-200'
                        }`}
                        style={{ animationDelay: `${s * 200}ms` }}
                      />
                    ))}
                  </div>

                  <div className="inline-block px-4 py-1 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 text-orange-800 font-extrabold text-xs border border-orange-300 mb-1">
                    {lastResult.title}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">
                    {lastResult.isSurvivalOver
                      ? `💥 Game Over! ${playerName} Bertahan ${lastResult.correctCount} Soal!`
                      : lastResult.stars === 3
                      ? `🎉 Luar Biasa, ${playerName}! Kamu Juara Sejati!`
                      : lastResult.stars === 2
                      ? `👏 Keren, ${playerName}! Sedikit Lagi Bintang 3!`
                      : `💪 Latihan yang Bagus, ${playerName}! Ayo Coba Lagi!`}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Hasil latihan ini sudah dicatat rapi di histori nilai browser kamu.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-center shadow-sm">
                    <span className="text-xs font-bold text-amber-700">Total Skor</span>
                    <div className="text-2xl sm:text-3xl font-black text-amber-600 mt-1">{lastResult.score}</div>
                    <span className="text-[10px] text-amber-500 font-semibold">Poin Petualangan</span>
                  </div>

                  <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200 text-center shadow-sm">
                    <span className="text-xs font-bold text-emerald-700">Akurasi</span>
                    <div className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1">{lastResult.accuracy}%</div>
                    <span className="text-[10px] text-emerald-600 font-semibold">
                      {lastResult.correctCount} dari {lastResult.totalQuestions} Benar
                    </span>
                  </div>

                  <div className="bg-sky-50 rounded-2xl p-4 border border-sky-200 text-center shadow-sm">
                    <span className="text-xs font-bold text-sky-700">Rata-rata Waktu</span>
                    <div className="text-2xl sm:text-3xl font-black text-sky-600 mt-1">{lastResult.avgTimeSec}s</div>
                    <span className="text-[10px] text-sky-600 font-semibold">per soal</span>
                  </div>

                  <div className="bg-purple-50 rounded-2xl p-4 border border-purple-200 text-center shadow-sm">
                    <span className="text-xs font-bold text-purple-700">Reaksi Kilat (&lt;3s)</span>
                    <div className="text-2xl sm:text-3xl font-black text-purple-600 mt-1">{lastResult.fastCount}</div>
                    <span className="text-[10px] text-purple-500 font-semibold">Refleks Hafal!</span>
                  </div>
                </div>

                {lastResult.failedQuestions.length > 0 && (
                  <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl p-4 border-2 border-orange-200 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                    <div>
                      <h4 className="font-extrabold text-sm text-orange-900 flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-orange-600 fill-orange-500" />
                        <span>Ada {lastResult.failedQuestions.length} Makhluk yang Perlu Dijinakkan!</span>
                      </h4>
                      <p className="text-xs text-orange-700 mt-0.5">
                        Latih kembali hanya soal yang tadi salah agar langsung hafal di luar kepala.
                      </p>
                    </div>

                    <button
                      onClick={handleRemedialFailed}
                      className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs shadow-md whitespace-nowrap flex items-center gap-1.5 transform active:scale-95 transition-all"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Remedial Soal Ini Saja</span>
                    </button>
                  </div>
                )}

                {/* Detail Evaluasi Soal */}
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 mb-3 flex items-center justify-between">
                    <span>Evaluasi Jawaban Setiap Soal:</span>
                    <span className="text-xs font-semibold text-slate-500">
                      Salah: {lastResult.wrongCount} • Dilewati: {lastResult.skippedCount}
                    </span>
                  </h3>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1 rounded-2xl border border-slate-100 p-2">
                    {lastResult.reviewItems.map((item, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center justify-between p-3 rounded-xl border text-sm font-bold transition-all ${
                          item.isCorrect
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-rose-50/80 border-rose-200 text-rose-900'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {item.isCorrect ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                          ) : (
                            <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
                          )}
                          <span className="text-base font-extrabold">
                            {item.a} × {item.b} = {item.ans}
                          </span>
                          {item.isCore && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-200 text-orange-800 font-bold">
                              Bandel
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs">
                          {item.isCorrect ? (
                            <span className="text-emerald-700 font-semibold">
                              Dijawab: {item.userAns} ({((item.timeSpentMs || 0) / 1000).toFixed(1)}s)
                            </span>
                          ) : item.isSkipped ? (
                            <span className="text-amber-700 font-semibold">Dilewati</span>
                          ) : (
                            <span className="text-rose-700 font-semibold">Jawabanmu: {item.userAns}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tombol Aksi & Sertifikat */}
                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => startGame()}
                    className="flex-1 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-400/30 transform active:scale-95 transition-all"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Latihan Lagi</span>
                  </button>

                  <button
                    onClick={() => setShowCertificate(true)}
                    className="py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/20 transition-all"
                    title="Buka Sertifikat Kelulusan Resmi Pulau Angka"
                  >
                    <Medal className="w-4 h-4" />
                    <span>Sertifikat Juara 🎓</span>
                  </button>

                  <button
                    onClick={handleShareResult}
                    className="py-3 px-3.5 rounded-2xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                    title="Salin hasil nilai untuk dibagikan ke WhatsApp"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Salin</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('bestiary')}
                    className="py-3 px-3.5 rounded-2xl bg-purple-100 hover:bg-purple-200 text-purple-800 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Koleksi</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================== */}
        {/* TAB 2: ENSIKLOPEDIA MAKHLUK (BESTIARY)   */}
        {/* ======================================== */}
        {activeTab === 'bestiary' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-amber-100 shadow-xl space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-amber-500" />
                  <span>Buku Ensiklopedia Makhluk Angka</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Koleksi seluruh spesies perkalian! Menangkan latihan kilat (&lt;3 detik) untuk menetaskan telur menjadi Makhluk Emas.
                </p>
              </div>

              {/* Progress Koleksi Bar */}
              <div className="bg-amber-50 rounded-2xl p-3 border border-amber-200 text-right">
                <div className="text-xs font-bold text-amber-800">
                  Terkoleksi: <b>{bestiaryStats.hatchedTotal}</b> / {bestiaryStats.totalSpecies} Spesies
                </div>
                <div className="w-40 h-2 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
                    style={{ width: `${(bestiaryStats.hatchedTotal / bestiaryStats.totalSpecies) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Filter Koleksi */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-400">Filter:</span>
              <button
                onClick={() => setBestiaryFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  bestiaryFilter === 'all' ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua ({bestiaryStats.totalSpecies})
              </button>
              <button
                onClick={() => setBestiaryFilter('bandel')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  bestiaryFilter === 'bandel' ? 'bg-orange-500 text-white shadow-sm' : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
                }`}
              >
                Makhluk Bandel (15 Inti 🔥)
              </button>
              <button
                onClick={() => setBestiaryFilter('gold')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  bestiaryFilter === 'gold' ? 'bg-yellow-500 text-white shadow-sm' : 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100'
                }`}
              >
                Emas / Master ({bestiaryStats.goldCount} ✨)
              </button>
            </div>

            {/* Grid Kartu Koleksi Makhluk */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 max-h-[520px] overflow-y-auto pr-1">
              {bestiaryStats.allUniquePairs
                .filter(p => {
                  if (bestiaryFilter === 'bandel') return p.isCore;
                  if (bestiaryFilter === 'gold') {
                    const data = matrixData[p.key];
                    return data && data.lastStatus === 'master';
                  }
                  return true;
                })
                .map(p => {
                  const data = matrixData[p.key];
                  const stage = data?.lastStatus === 'master' ? 'gold' : data?.lastStatus === 'slow' ? 'adult' : data && data.attempts > 0 ? 'hatch' : 'egg';

                  return (
                    <div
                      key={p.key}
                      onClick={() => {
                        toast(
                          `Makhluk ${p.a} × ${p.b} = ${p.a * p.b}\n` +
                          `${getMnemonicTrick(p.a, p.b)}\n` +
                          `Status: ${stage.toUpperCase()} • Tercepat: ${data ? (data.fastestMs/1000).toFixed(1) + 's' : '-'}`
                        );
                      }}
                      className={`cursor-pointer rounded-2xl p-3 border-2 flex flex-col items-center justify-center text-center transition-all hover:scale-105 ${
                        stage === 'gold'
                          ? 'bg-gradient-to-b from-yellow-50 to-amber-100 border-amber-400 shadow-md'
                          : stage === 'adult'
                          ? 'bg-emerald-50/60 border-emerald-300'
                          : stage === 'hatch'
                          ? 'bg-sky-50/60 border-sky-300'
                          : 'bg-slate-50 border-slate-200 opacity-60'
                      }`}
                    >
                      <CreatureAvatar
                        seed={p.a * 10 + p.b}
                        stage={stage}
                        size={65}
                        isFloating={stage !== 'egg'}
                        hasStreakAura={stage === 'gold'}
                      />
                      <div className="font-black text-sm text-slate-800 mt-2">
                        {p.a} × {p.b}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500">
                        = {p.a * p.b}
                      </div>
                      {p.isCore && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-700 font-extrabold mt-1">
                          Bandel 🔥
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ======================================== */}
        {/* TAB 3: PETA PROGRES MATRIKS 10 × 10      */}
        {/* ======================================== */}
        {activeTab === 'matrix' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-sky-100 shadow-xl space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-2">
                  <Target className="w-6 h-6 text-teal-600" />
                  <span>Peta Progres Perkalian 10 × 10</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lihat angka mana saja yang sudah kamu kuasai kilat (&lt;3 detik) dan mana yang butuh latihan lagi.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-md bg-emerald-500 inline-block shadow-sm" />
                  <span>Hafal Kilat (&lt;3s)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-md bg-amber-400 inline-block shadow-sm" />
                  <span>Cukup Lancar</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-md bg-rose-400 inline-block shadow-sm" />
                  <span>Makhluk Bandel 🔥</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-md bg-slate-100 border border-slate-300 inline-block" />
                  <span>Belum Dicoba</span>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="inline-block min-w-full">
                <div className="grid grid-cols-11 gap-1.5 text-center font-bold text-xs sm:text-sm">
                  <div className="p-2 font-black text-slate-400 bg-slate-100 rounded-xl">×</div>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => (
                    <div key={c} className="p-2 font-black text-sky-700 bg-sky-100/70 rounded-xl">
                      {c}
                    </div>
                  ))}

                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(r => (
                    <React.Fragment key={r}>
                      <div className="p-2 font-black text-sky-700 bg-sky-100/70 rounded-xl flex items-center justify-center">
                        {r}
                      </div>

                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => {
                        const key = `${Math.min(r, c)}x${Math.max(r, c)}`;
                        const data = matrixData[key];
                        const isCore = isCoreFact(r, c);

                        let bgClass = 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-slate-400';
                        if (data) {
                          if (data.lastStatus === 'master') {
                            bgClass = 'bg-emerald-500 text-white font-black shadow-sm';
                          } else if (data.lastStatus === 'slow') {
                            bgClass = 'bg-amber-400 text-slate-900 font-black shadow-sm';
                          } else {
                            bgClass = isCore
                              ? 'bg-rose-400 text-white font-black shadow-sm'
                              : 'bg-sky-200 text-sky-900 font-bold';
                          }
                        } else if (isCore) {
                          bgClass = 'bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 font-extrabold';
                        }

                        return (
                          <button
                            key={`${r}-${c}`}
                            onClick={() => {
                              toast(
                                `Perkalian ${r} × ${c} = ${r * c}\n${
                                  data ? `Dicoba ${data.attempts}x, tercepat ${(data.fastestMs / 1000).toFixed(1)}s` : 'Belum pernah dicoba'
                                }`
                              );
                            }}
                            className={`p-2 rounded-xl transition-all transform active:scale-90 flex flex-col items-center justify-center min-h-[42px] sm:min-h-[48px] ${bgClass}`}
                            title={`${r} × ${c} = ${r * c}`}
                          >
                            <span>{r * c}</span>
                            {isCore && !data && <span className="text-[8px] opacity-75 font-normal">Bandel</span>}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-sky-50 rounded-2xl p-4 border border-sky-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-sky-900 font-medium">
                💡 <b>Tips Belajar:</b> Kotak merah adalah 15 Makhluk Bandel yang paling sering salah. Kuasai kotak merah dulu agar nilai matematikamu melonjak!
              </div>
              <button
                onClick={() => startGame([3, 4, 6, 7, 8], 'count', 15)}
                className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs shadow-md whitespace-nowrap flex items-center gap-1.5"
              >
                <Flame className="w-4 h-4" />
                <span>Latih Khusus Makhluk Bandel</span>
              </button>
            </div>
          </div>
        )}

        {/* ======================================== */}
        {/* TAB 4: HISTORI & REKAP NILAI TERSIMPAN   */}
        {/* ======================================== */}
        {activeTab === 'histori' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {statsOverview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl p-4 border border-sky-100 shadow-md text-center">
                  <span className="text-xs font-bold text-slate-400">Total Sesi Latihan</span>
                  <div className="text-2xl font-black text-slate-800 mt-1">{statsOverview.totalSessions} Kali</div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-sky-100 shadow-md text-center">
                  <span className="text-xs font-bold text-slate-400">Rata-rata Akurasi</span>
                  <div className="text-2xl font-black text-emerald-600 mt-1">{statsOverview.avgAccuracy}%</div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-sky-100 shadow-md text-center">
                  <span className="text-xs font-bold text-slate-400">Skor Tertinggi</span>
                  <div className="text-2xl font-black text-amber-500 mt-1">{statsOverview.highestScore}</div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-sky-100 shadow-md text-center">
                  <span className="text-xs font-bold text-slate-400">Waktu Tercepat</span>
                  <div className="text-2xl font-black text-purple-600 mt-1">{statsOverview.fastestAvg}s /soal</div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-sky-100 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                    <History className="w-6 h-6 text-purple-600" />
                    <span>Histori Nilai Latihan Tersimpan</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Data riwayat pengerjaan soal dan rekap nilai otomatis tersimpan di peramban ini.
                  </p>
                </div>

                {scoreHistory.length > 0 && (
                  <button
                    onClick={handleResetHistory}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Histori</span>
                  </button>
                )}
              </div>

              {scoreHistory.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-16 h-16 rounded-3xl bg-purple-50 text-purple-500 flex items-center justify-center mx-auto text-2xl font-black">
                    📝
                  </div>
                  <h3 className="font-extrabold text-slate-700 text-base">Belum Ada Riwayat Nilai</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Yuk mainkan latihan soal perkalian sekarang! Semua skor, akurasi, dan kecepatanmu akan dicatat rapi di sini.
                  </p>
                  <button
                    onClick={() => {
                      setActiveTab('bermain');
                      sfx.tap();
                    }}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs shadow-md inline-flex items-center gap-1.5"
                  >
                    <Play className="w-4 h-4" />
                    <span>Mulai Main Sekarang</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {scoreHistory.map(item => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-md transition-all bg-gradient-to-r from-white to-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-800">{item.mode}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                            {item.date}
                          </span>
                          {item.playerName && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              👤 {item.playerName}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                          <span>Angka: {item.selectedNumbers.map(n => `×${n}`).join(', ')}</span>
                          <span>•</span>
                          <span>
                            {item.correctCount} Benar / {item.totalQuestions} Soal
                          </span>
                          <span>•</span>
                          <span>Rata-rata: {item.avgTimeSec}s</span>
                        </div>
                        {item.title && <div className="text-[11px] font-bold text-purple-600">{item.title}</div>}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map(s => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${s <= item.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`}
                            />
                          ))}
                        </div>

                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-400">Akurasi</div>
                          <div className={`text-base font-black ${item.accuracy >= 80 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {item.accuracy}%
                          </div>
                        </div>

                        <div className="text-right min-w-[70px]">
                          <div className="text-xs font-bold text-slate-400">Skor</div>
                          <div className="text-lg font-black text-purple-600">{item.score}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* 3. MODAL SERTIFIKAT JUARA PETUALANG PULAU ANGKA         */}
      {/* ======================================================== */}
      {showCertificate && lastResult && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:p-0 print:bg-white animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-10 max-w-2xl w-full border-8 border-amber-300 shadow-2xl relative print:border-none print:shadow-none text-center space-y-4">
            <button
              onClick={() => setShowCertificate(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 print:hidden"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header Sertifikat */}
            <div className="flex items-center justify-center gap-2">
              <Medal className="w-10 h-10 text-amber-500 fill-amber-400 animate-bounce" />
            </div>

            <div className="uppercase tracking-widest text-xs font-black text-amber-700">
              Kementerian Petualangan Matematika
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
              Sertifikat Kehormatan
            </h2>
            <div className="w-24 h-1 bg-gradient-to-r from-amber-400 to-orange-500 mx-auto rounded-full" />

            <p className="text-xs sm:text-sm text-slate-500">Diberikan dengan bangga kepada petualang hebat:</p>
            <div className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-600 via-amber-600 to-purple-600 py-1">
              {playerName}
            </div>

            <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              Telah berhasil menyelesaikan tantangan perkalian di <b>Pulau Angka</b> dengan capaian gemilang dan dianugerahi gelar:
            </p>

            <div className="inline-block px-5 py-2 rounded-2xl bg-amber-100 text-amber-900 font-black text-base border-2 border-amber-300">
              {lastResult.title}
            </div>

            {/* Statistik Bintang & Skor */}
            <div className="flex items-center justify-center gap-6 py-2 border-y border-amber-100">
              <div>
                <div className="text-xs text-slate-400 font-bold">Skor Akhir</div>
                <div className="text-xl font-black text-slate-800">{lastResult.score} Poin</div>
              </div>
              <div className="h-8 w-px bg-slate-200" />
              <div>
                <div className="text-xs text-slate-400 font-bold">Akurasi</div>
                <div className="text-xl font-black text-emerald-600">{lastResult.accuracy}%</div>
              </div>
              <div className="h-8 w-px bg-slate-200" />
              <div>
                <div className="text-xs text-slate-400 font-bold">Rating Bintang</div>
                <div className="flex items-center justify-center text-amber-400 fill-amber-400 mt-1">
                  {'⭐'.repeat(lastResult.stars)}
                </div>
              </div>
            </div>

            {/* Tanggal & Tanda Tangan */}
            <div className="flex items-center justify-between pt-4 text-xs font-semibold text-slate-500 px-6">
              <div>
                <div>Diterbitkan Pada:</div>
                <div className="font-bold text-slate-800 mt-0.5">{new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}</div>
              </div>

              <div className="text-right">
                <div className="font-script text-lg text-purple-700 font-bold italic">Pulau Angka Official</div>
                <div className="font-bold text-slate-800 mt-0.5">Dewan Guru Aritmatika</div>
              </div>
            </div>

            {/* Tombol Cetak Sertifikat */}
            <div className="pt-4 flex items-center justify-center gap-3 print:hidden">
              <button
                onClick={() => window.print()}
                className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-md flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Sertifikat / Simpan PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Style CSS Khusus */}
      <style jsx global>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
        .animate-shake {
          animation: shake 0.35s cubic-bezier(.36,.07,.19,.97) both;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }

        @media print {
          body {
            background: white !important;
          }
          header, button, nav {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
