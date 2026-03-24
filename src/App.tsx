/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Dumbbell, 
  Timer, 
  Flame, 
  ChevronRight, 
  RotateCcw, 
  CheckCircle2, 
  Zap, 
  Coffee, 
  Settings2,
  Calendar,
  ArrowLeft,
  Loader2,
  Trophy,
  Youtube,
  LogOut,
  User as UserIcon,
  Medal,
  Star,
  MessageSquare,
  History,
  X,
  Send,
  Languages,
  Footprints,
  Navigation,
  Play,
  Square,
  Timer as TimerIcon,
  ChevronDown,
  Smartphone,
  Share2,
  ExternalLink,
  Globe,
  Heart
} from 'lucide-react';
import { UserProfile, Goal, FitnessLevel, EnergyLevel, WorkoutPlan, WorkoutHistory, RunSession } from './types';
import { GeminiService } from './services/gemini';
import { auth, db, signIn, signOut } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, updateDoc, collection, query, orderBy, limit, addDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Geolocation } from '@capacitor/geolocation';

import { MapContainer, TileLayer, Polyline, CircleMarker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workout, setWorkout] = useState<WorkoutPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [energy, setEnergy] = useState<EnergyLevel>(EnergyLevel.NORMAL);
  const [showSettings, setShowSettings] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [showRunning, setShowRunning] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [history, setHistory] = useState<WorkoutHistory[]>([]);
  const [runs, setRuns] = useState<RunSession[]>([]);
  const [isTrackingRun, setIsTrackingRun] = useState(false);
  const [runStartTime, setRunStartTime] = useState<number | null>(null);
  const [runDistance, setRunDistance] = useState(0);
  const [lastPosition, setLastPosition] = useState<{ lat: number, lng: number } | null>(null);
  const [runPath, setRunPath] = useState<[number, number][]>([]);
  const [runDuration, setRunDuration] = useState(0);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [explainingExercise, setExplainingExercise] = useState<string | null>(null);
  const [banglaExplanation, setBanglaExplanation] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  const handleShare = async () => {
    const shareData = {
      title: 'Zurve | Best AI Fitness App',
      text: 'Transform your body with Zurve, the ultimate AI-powered home fitness app. Be Fit Be Strong!',
      url: 'https://zurve.farhadurrahman.top/'
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error('Share failed:', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.url);
        alert('Link copied to clipboard!');
      } catch (err) {
        console.error('Clipboard failed:', err);
      }
    }
  };
  const [authReady, setAuthReady] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);
  const [dailyChallenge, setDailyChallenge] = useState<string | null>(null);
  const [challengeCompleted, setChallengeCompleted] = useState(false);
  const [recoveryTip, setRecoveryTip] = useState<string | null>(null);

  const gemini = useMemo(() => new GeminiService(), []);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Dark });
      StatusBar.setBackgroundColor({ color: '#09090b' }); // zinc-950
    }
  }, []);

  const hapticFeedback = async (style: ImpactStyle = ImpactStyle.Light) => {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style });
    }
  };

  const bmi = useMemo(() => {
    if (!profile?.weight || !profile?.height) return null;
    const heightInMeters = profile.height / 100;
    return (profile.weight / (heightInMeters * heightInMeters)).toFixed(1);
  }, [profile?.weight, profile?.height]);

  const achievementsList = [
    { id: 'first_steps', label: 'First Steps', description: 'Complete your first workout', icon: Zap },
    { id: 'week_warrior', label: 'Week Warrior', description: 'Maintain a 7-day streak', icon: Flame },
    { id: 'elite_athlete', label: 'Elite Athlete', description: 'Reach 1000 AP', icon: Trophy },
    { id: 'consistent', label: 'Consistent', description: 'Complete 10 workouts', icon: Calendar },
    { id: 'master', label: 'Master', description: 'Reach 5000 AP', icon: Medal },
  ];

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }

    const userDoc = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userDoc, (doc) => {
      if (doc.exists()) {
        setProfile(doc.data() as UserProfile);
      } else {
        // New user setup
        const newProfile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || 'Athlete',
          photoURL: user.photoURL || undefined,
          age: 25,
          weight: 70,
          height: 175,
          goal: Goal.FITNESS,
          level: FitnessLevel.BEGINNER,
          time: 30,
          equipment: 'none',
          points: 0,
          completedDays: 0,
          streak: 0,
          bestStreak: 0,
          achievements: [],
          stats: {
            physical: 10,
            discipline: 10,
            relationship: 10,
            ambition: 10,
            intellect: 10,
          },
        };
        setDoc(userDoc, newProfile).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${user.uid}`));
      }
    }, (e) => handleFirestoreError(e, OperationType.GET, `users/${user.uid}`));

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    const fetchChallenge = async () => {
      try {
        const challenge = await gemini.generateDailyChallenge();
        setDailyChallenge(challenge);
      } catch (error) {
        console.error("Failed to fetch daily challenge:", error);
      }
    };
    fetchChallenge();
  }, [gemini]);

  useEffect(() => {
    if (showHistory && user) {
      const q = query(
        collection(db, 'users', user.uid, 'history'), 
        orderBy('date', 'desc'), 
        limit(20)
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const historyData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as WorkoutHistory[];
        setHistory(historyData);
      }, (e) => handleFirestoreError(e, OperationType.LIST, `users/${user.uid}/history`));
      return () => unsubscribe();
    }
  }, [showHistory, user]);

  useEffect(() => {
    if (showLeaderboard) {
      const q = query(collection(db, 'leaderboard'), orderBy('points', 'desc'), limit(10));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const entries = snapshot.docs.map(doc => doc.data());
        setLeaderboard(entries);
      }, (e) => handleFirestoreError(e, OperationType.LIST, 'leaderboard'));
      return () => unsubscribe();
    }
  }, [showLeaderboard]);

  useEffect(() => {
    let interval: any;
    if (isTrackingRun) {
      interval = setInterval(() => {
        setRunDuration(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isTrackingRun]);

  useEffect(() => {
    let watchId: string;
    if (isTrackingRun) {
      const startWatching = async () => {
        watchId = await Geolocation.watchPosition({
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }, (position) => {
          if (position) {
            const { latitude, longitude } = position.coords;
            if (lastPosition) {
              const dist = calculateDistance(lastPosition.lat, lastPosition.lng, latitude, longitude);
              if (dist > 0.005) { // Only add if more than 5 meters
                setRunDistance(prev => prev + dist);
                setRunPath(prev => [...prev, [latitude, longitude]]);
              }
            } else {
              setRunPath([[latitude, longitude]]);
            }
            setLastPosition({ lat: latitude, lng: longitude });
          }
        });
      };
      startWatching();
    }
    return () => {
      if (watchId) Geolocation.clearWatch({ id: watchId });
    };
  }, [isTrackingRun, lastPosition]);

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const d = R * c; // Distance in km
    return d;
  };

  const handleStartRun = async () => {
    if (Capacitor.isNativePlatform()) {
      const permissions = await Geolocation.checkPermissions();
      if (permissions.location !== 'granted') {
        const request = await Geolocation.requestPermissions();
        if (request.location !== 'granted') {
          console.warn("Location permission is required to track your run.");
          return;
        }
      }
    }
    
    await hapticFeedback(ImpactStyle.Medium);
    setIsTrackingRun(true);
    setRunStartTime(Date.now());
    setRunDistance(0);
    setRunDuration(0);
    setRunPath([]);
    setLastPosition(null);
  };

  const handleStopRun = async () => {
    if (!profile || !user) return;
    
    await hapticFeedback(ImpactStyle.Heavy);
    setIsTrackingRun(false);
    
    const durationInMinutes = runDuration / 60;
    const pace = runDistance > 0 ? durationInMinutes / runDistance : 0;
    const pointsEarned = Math.round(runDistance * 50) + Math.round(durationInMinutes * 2);

    if (runDistance < 0.1) {
      alert("Run too short to save. Keep going next time!");
      return;
    }

    try {
      const userRef = doc(db, 'users', user.uid);
      const newPoints = (profile.points || 0) + pointsEarned;
      const newTotalDistance = (profile.totalDistance || 0) + runDistance;
      const newTotalRuns = (profile.totalRuns || 0) + 1;

      await updateDoc(userRef, {
        points: newPoints,
        totalDistance: newTotalDistance,
        totalRuns: newTotalRuns,
        stats: {
          ...profile.stats,
          physical: Math.min(100, (profile.stats?.physical || 10) + Math.round(runDistance * 2)),
          discipline: Math.min(100, (profile.stats?.discipline || 10) + 1),
        }
      });

      await addDoc(collection(db, 'users', user.uid, 'runs'), {
        uid: user.uid,
        date: new Date().toISOString(),
        distance: runDistance,
        duration: durationInMinutes,
        pace,
        pointsEarned
      });

      alert(`Run saved! You covered ${runDistance.toFixed(2)}km and earned ${pointsEarned} AP!`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    if (showRunning && user) {
      const q = query(
        collection(db, 'users', user.uid, 'runs'), 
        orderBy('date', 'desc'), 
        limit(10)
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const runsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as RunSession[];
        setRuns(runsData);
      }, (e) => handleFirestoreError(e, OperationType.LIST, `users/${user.uid}/runs`));
      return () => unsubscribe();
    }
  }, [showRunning, user]);

  const handleGenerateWorkout = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const plan = await gemini.generateWorkout(profile, energy, profile.completedDays);
      setWorkout(plan);
    } catch (error) {
      console.error("Failed to generate workout:", error);
    } finally {
      setLoading(false);
    }
  };

  const checkAchievements = (profile: UserProfile, newPoints: number, newDays: number, newStreak: number) => {
    const newAchievements = [...(profile.achievements || [])];
    const milestones = [
      { id: 'first_steps', label: 'First Steps', condition: newDays >= 1 },
      { id: 'week_warrior', label: 'Week Warrior', condition: newStreak >= 7 },
      { id: 'elite_athlete', label: 'Elite Athlete', condition: newPoints >= 1000 },
      { id: 'consistent', label: 'Consistent', condition: newDays >= 10 },
      { id: 'master', label: 'Master', condition: newPoints >= 5000 },
    ];

    milestones.forEach(m => {
      if (m.condition && !newAchievements.includes(m.id)) {
        newAchievements.push(m.id);
      }
    });

    return newAchievements;
  };

  const handleCompleteWorkout = async () => {
    if (!profile || !user || !workout) return;
    
    await hapticFeedback(ImpactStyle.Heavy);

    const pointsEarned = energy === EnergyLevel.TIRED ? 50 : energy === EnergyLevel.ENERGIZED ? 150 : 100;
    const newPoints = (profile.points || 0) + pointsEarned;
    const newDays = (profile.completedDays || 0) + 1;

    // Streak logic
    let newStreak = profile.streak || 0;
    const lastWorkout = profile.lastWorkoutAt ? new Date(profile.lastWorkoutAt) : null;
    const today = new Date();
    
    if (lastWorkout) {
      const diffTime = Math.abs(today.getTime() - lastWorkout.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        newStreak += 1;
      } else if (diffDays > 1) {
        newStreak = 1;
      }
    } else {
      newStreak = 1;
    }

    const newBestStreak = Math.max(newStreak, profile.bestStreak || 0);
    const newAchievements = checkAchievements(profile, newPoints, newDays, newStreak);

    try {
      const userRef = doc(db, 'users', user.uid);
      const leaderboardRef = doc(db, 'leaderboard', user.uid);

      const updateData = {
        points: newPoints,
        completedDays: newDays,
        streak: newStreak,
        bestStreak: newBestStreak,
        achievements: newAchievements,
        lastWorkoutAt: new Date().toISOString(),
        stats: {
          ...profile.stats,
          physical: Math.min(100, (profile.stats?.physical || 10) + 2),
          discipline: Math.min(100, (profile.stats?.discipline || 10) + 1),
        }
      };

      await updateDoc(userRef, updateData);

      await setDoc(leaderboardRef, {
        uid: user.uid,
        displayName: profile.displayName,
        photoURL: profile.photoURL || null,
        points: newPoints,
        completedDays: newDays
      });

      // Save to history
      await addDoc(collection(db, 'users', user.uid, 'history'), {
        uid: user.uid,
        title: workout.title,
        date: new Date().toISOString(),
        duration: workout.duration,
        pointsEarned,
        energy
      });

      if (newAchievements.length > (profile.achievements?.length || 0)) {
        alert("New Achievement Unlocked! Check your achievements tab.");
      }

      setWorkout(null);
      alert(`Workout complete! You earned ${pointsEarned} AP!`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatLoading(true);
    
    try {
      const geminiHistory = chatMessages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));
      const response = await gemini.chat(userMsg, geminiHistory, profile || undefined);
      setChatMessages(prev => [...prev, { role: 'model', text: response }]);
    } catch (error) {
      console.error("Chat error:", error);
      setChatMessages(prev => [...prev, { role: 'model', text: "I'm sorry, I'm having trouble connecting right now. Let's try again in a moment!" }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleExplainInBangla = async (exerciseName: string) => {
    setExplainingExercise(exerciseName);
    setBanglaExplanation(null);
    try {
      const explanation = await gemini.explainInBangla(exerciseName);
      setBanglaExplanation(explanation);
    } catch (error) {
      console.error("Bangla explanation error:", error);
    }
  };

  const handleCompleteChallenge = async () => {
    if (!profile || !user || challengeCompleted) return;
    
    await hapticFeedback(ImpactStyle.Medium);

    const pointsEarned = 25;
    const newPoints = (profile.points || 0) + pointsEarned;

    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { points: newPoints });
      setChallengeCompleted(true);
      alert(`Challenge complete! You earned ${pointsEarned} AP!`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleRestDay = async () => {
    setLoading(true);
    try {
      const tip = await gemini.chat("Give me one short, effective recovery tip for a rest day.", []);
      setRecoveryTip(tip);
    } catch (error) {
      console.error("Rest day error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleModifyWorkout = async (adjustment: string) => {
    if (!workout) return;
    setLoading(true);
    try {
      const modified = await gemini.modifyWorkout(workout, adjustment);
      setWorkout(modified);
    } catch (error) {
      console.error("Failed to modify workout:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6 flex flex-col items-center justify-center text-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md space-y-8"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="p-4 bg-emerald-500 rounded-2xl shadow-2xl shadow-emerald-500/20">
              <img src="/logo-transparent.png" className="w-12 h-12 object-contain" alt="Zurve" onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
              }} />
              <Dumbbell className="w-12 h-12 text-zinc-950 hidden fallback-icon" />
            </div>
            <h1 className="text-5xl font-black tracking-tighter">Zurve</h1>
            <p className="text-zinc-500 text-lg font-medium tracking-wide uppercase">Be Fit Be Strong</p>
          </div>
          <button 
            onClick={signIn}
            className="w-full bg-white text-zinc-950 font-bold py-4 rounded-2xl hover:bg-zinc-200 transition-all flex items-center justify-center gap-3"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            Continue with Google
          </button>
        </motion.div>
      </div>
    );
  }

  if (showSettings || (profile && profile.age === 25 && profile.weight === 70 && profile.completedDays === 0 && !showLeaderboard)) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 sm:p-8 lg:p-12 font-sans selection:bg-emerald-500/30">
        <div className="max-w-4xl mx-auto">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-12">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-500 rounded-2xl shadow-lg shadow-emerald-500/20">
                <Dumbbell className="w-8 h-8 text-zinc-950" />
              </div>
              <div>
                <h1 className="text-4xl sm:text-5xl font-black tracking-tighter uppercase">Profile <span className="text-emerald-500">Settings</span></h1>
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mt-1">Customize your training experience</p>
              </div>
            </div>
            <button onClick={signOut} className="flex items-center justify-center gap-2 px-6 py-3 bg-zinc-900 rounded-2xl border border-zinc-800 text-zinc-400 hover:text-red-500 hover:border-red-500/50 transition-all font-bold group">
              <LogOut className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              Sign Out
            </button>
          </header>
          
          <form onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const updatedProfile = {
              ...profile,
              age: parseInt(formData.get('age') as string),
              weight: parseInt(formData.get('weight') as string),
              height: parseInt(formData.get('height') as string),
              goal: formData.get('goal') as Goal,
              level: formData.get('level') as FitnessLevel,
              time: parseInt(formData.get('time') as string),
              equipment: formData.get('equipment') as string || 'none',
            };
            updateDoc(doc(db, 'users', user.uid), updatedProfile)
              .then(() => setShowSettings(false))
              .catch(e => handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}`));
          }} className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-7 space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Age</label>
                  <input required name="age" type="number" defaultValue={profile?.age} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg" />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Weight (kg)</label>
                  <input required name="weight" type="number" defaultValue={profile?.weight} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg" />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Height (cm)</label>
                <input required name="height" type="number" defaultValue={profile?.height} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Primary Goal</label>
                  <div className="relative">
                    <select name="goal" defaultValue={profile?.goal} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg appearance-none cursor-pointer">
                      <option value={Goal.FAT_LOSS}>Fat Loss</option>
                      <option value={Goal.MUSCLE_GAIN}>Muscle Gain</option>
                      <option value={Goal.FITNESS}>General Fitness</option>
                    </select>
                    <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Experience Level</label>
                  <div className="relative">
                    <select name="level" defaultValue={profile?.level} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg appearance-none cursor-pointer">
                      <option value={FitnessLevel.BEGINNER}>Beginner</option>
                      <option value={FitnessLevel.INTERMEDIATE}>Intermediate</option>
                    </select>
                    <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Daily Training Time (min)</label>
                <input required name="time" type="number" defaultValue={profile?.time} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg" />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] ml-1">Available Equipment (optional)</label>
                <input name="equipment" type="text" placeholder="e.g. dumbbells, pull-up bar" defaultValue={profile?.equipment === 'none' ? '' : profile?.equipment} className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500 transition-all font-bold text-lg" />
              </div>

              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <button type="submit" className="flex-[2] bg-emerald-500 text-zinc-950 font-black py-5 rounded-2xl hover:bg-emerald-400 transition-all flex items-center justify-center gap-3 shadow-xl shadow-emerald-500/20 uppercase tracking-widest text-sm">
                  Save Changes
                  <CheckCircle2 className="w-6 h-6" />
                </button>
                <button type="button" onClick={() => setShowSettings(false)} className="flex-1 bg-zinc-900 text-zinc-400 font-bold py-5 rounded-2xl border border-zinc-800 hover:bg-zinc-800 transition-all uppercase tracking-widest text-sm">
                  Cancel
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-8">
              <div className="p-8 bg-zinc-900 rounded-[2.5rem] border border-zinc-800 space-y-6 relative overflow-hidden group">
                <div className="absolute -right-8 -top-8 opacity-5 group-hover:scale-110 transition-transform">
                  <Smartphone className="w-48 h-48" />
                </div>
                <div className="relative space-y-6">
                  <h3 className="text-xl font-black uppercase tracking-tight">Get the App</h3>
                  <p className="text-zinc-400 text-sm leading-relaxed">Take Zurve with you everywhere. Follow these steps to generate your own Android APK:</p>
                  <div className="space-y-4">
                    {[
                      "Export project as ZIP (Settings → Export)",
                      "Extract and open 'android' in Android Studio",
                      "Build → Build Bundle(s) / APK(s) → Build APK(s)",
                      "Find APK in app/build/outputs/apk/debug/"
                    ].map((step, i) => (
                      <div key={i} className="flex items-start gap-4">
                        <div className="w-6 h-6 rounded-lg bg-zinc-800 flex items-center justify-center text-[10px] font-black text-emerald-500 shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <p className="text-xs text-zinc-500 font-medium leading-relaxed">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-8 bg-emerald-500/5 border border-emerald-500/10 rounded-[2.5rem] space-y-4">
                <div className="flex items-center gap-3 text-emerald-500">
                  <Zap className="w-6 h-6" />
                  <span className="text-xs font-black uppercase tracking-widest">Pro Tip</span>
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed italic">
                  "Updating your profile helps our Zurve AI Coach generate more accurate and effective workout plans tailored specifically to your body and goals."
                </p>
              </div>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const MapUpdater = ({ center }: { center: [number, number] }) => {
    const map = useMap();
    useEffect(() => {
      map.setView(center, map.getZoom());
    }, [center, map]);
    return null;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30">
      <header className="sticky top-0 z-20 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 cursor-pointer" onClick={() => {
            setShowLeaderboard(false);
            setShowAchievements(false);
            setShowProgress(false);
            setShowRunning(false);
            setShowHistory(false);
            setWorkout(null);
          }}>
            <img src="/logo-transparent.png" className="w-6 h-6 sm:w-8 sm:h-8 object-contain" alt="Zurve" onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
            }} />
            <Dumbbell className="w-6 h-6 sm:w-8 sm:h-8 text-emerald-500 hidden fallback-icon" />
            <span className="font-bold text-xl sm:text-2xl tracking-tight">Zurve</span>
          </div>
          
          <div className="hidden md:flex items-center gap-6 text-sm font-bold text-zinc-500">
            <button onClick={() => setShowRunning(true)} className={`hover:text-emerald-500 transition-colors ${showRunning ? 'text-emerald-500' : ''}`}>Running</button>
            <button onClick={() => setShowLeaderboard(true)} className={`hover:text-emerald-500 transition-colors ${showLeaderboard ? 'text-emerald-500' : ''}`}>Leaderboard</button>
            <button onClick={() => setShowHistory(true)} className={`hover:text-emerald-500 transition-colors ${showHistory ? 'text-emerald-500' : ''}`}>History</button>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <button 
                onClick={() => setShowAchievements(!showAchievements)}
                className={`p-2 rounded-xl transition-all ${showAchievements ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20' : 'hover:bg-zinc-900 text-zinc-400'}`}
              >
                <Medal className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setShowProgress(!showProgress)}
                className={`p-2 rounded-xl transition-all ${showProgress ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20' : 'hover:bg-zinc-900 text-zinc-400'}`}
              >
                <Zap className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800 shadow-inner">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span className="text-xs sm:text-sm font-bold">{profile?.points || 0} <span className="hidden xs:inline">AP</span></span>
            </div>

            <button onClick={() => setShowSettings(true)} className="flex items-center gap-2 p-1 pl-3 bg-zinc-900 rounded-xl border border-zinc-800 hover:bg-zinc-800 transition-all hover:scale-105 active:scale-95">
              <span className="hidden sm:inline text-xs font-bold text-zinc-400">{profile?.displayName?.split(' ')[0]}</span>
              {profile?.photoURL ? (
                <img src={profile.photoURL} className="w-8 h-8 rounded-lg object-cover" alt="Profile" />
              ) : (
                <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
                  <UserIcon className="w-5 h-5 text-zinc-950" />
                </div>
              )}
            </button>

            <button 
              onClick={handleShare}
              className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-zinc-400 hover:text-emerald-500 transition-all hover:scale-105 active:scale-95"
              title="Share Zurve"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 pb-32">
        <AnimatePresence mode="wait">
          {showLeaderboard ? (
            <motion.div 
              key="leaderboard"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-3xl mx-auto space-y-6"
            >
              <div className="flex items-center gap-3">
                <Trophy className="w-8 h-8 text-amber-500" />
                <h2 className="text-3xl font-bold tracking-tight">Global Leaderboard</h2>
              </div>
              <div className="bg-zinc-900 rounded-3xl border border-zinc-800 overflow-hidden">
                {leaderboard.map((entry, i) => (
                  <div key={entry.uid} className={`flex items-center gap-4 p-4 border-b border-zinc-800 last:border-0 ${entry.uid === user.uid ? 'bg-emerald-500/5' : ''}`}>
                    <div className="w-8 text-center font-mono font-bold text-zinc-500">
                      {i === 0 ? <Medal className="w-6 h-6 text-amber-500 mx-auto" /> : i + 1}
                    </div>
                    {entry.photoURL ? (
                      <img src={entry.photoURL} className="w-10 h-10 rounded-full" alt="" />
                    ) : (
                      <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center">
                        <UserIcon className="w-5 h-5 text-zinc-500" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-bold">{entry.displayName}</p>
                      <p className="text-xs text-zinc-500">{entry.completedDays} days completed</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-500">{entry.points} AP</p>
                    </div>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => setShowLeaderboard(false)}
                className="w-full bg-zinc-900 text-zinc-400 font-bold py-4 rounded-2xl hover:bg-zinc-800 transition-colors"
              >
                Back to Training
              </button>
            </motion.div>
          ) : showAchievements ? (
            <motion.div 
              key="achievements"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="flex items-center gap-3">
                <Medal className="w-8 h-8 text-amber-500" />
                <h2 className="text-3xl font-bold tracking-tight">Achievements</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {achievementsList.map((ach) => {
                  const isUnlocked = profile?.achievements?.includes(ach.id);
                  return (
                    <div key={ach.id} className={`p-5 rounded-2xl border transition-all flex items-center gap-4 ${isUnlocked ? 'bg-zinc-900 border-emerald-500/30' : 'bg-zinc-900/50 border-zinc-800 opacity-50'}`}>
                      <div className={`p-3 rounded-xl ${isUnlocked ? 'bg-emerald-500/10 text-emerald-500' : 'bg-zinc-800 text-zinc-600'}`}>
                        <ach.icon className="w-6 h-6" />
                      </div>
                      <div>
                        <p className={`font-bold ${isUnlocked ? 'text-zinc-100' : 'text-zinc-500'}`}>{ach.label}</p>
                        <p className="text-xs text-zinc-500">{ach.description}</p>
                      </div>
                      {isUnlocked && (
                        <div className="ml-auto">
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <button 
                onClick={() => setShowAchievements(false)}
                className="w-full bg-zinc-900 text-zinc-400 font-bold py-4 rounded-2xl hover:bg-zinc-800 transition-colors"
              >
                Back to Training
              </button>
            </motion.div>
          ) : showProgress ? (
            <motion.div 
              key="progress"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-4xl mx-auto space-y-8"
            >
              <div className="flex items-center gap-3">
                <Zap className="w-8 h-8 text-emerald-500" />
                <h2 className="text-3xl font-bold tracking-tight">Life Progress</h2>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {[
                  { id: 'physical', label: 'Physical', icon: Dumbbell, color: 'bg-emerald-500', description: 'Strength, endurance, and health.' },
                  { id: 'discipline', label: 'Discipline', icon: Timer, color: 'bg-orange-500', description: 'Consistency, focus, and willpower.' },
                  { id: 'relationship', label: 'Relationship', icon: Star, color: 'bg-pink-500', description: 'Connections, empathy, and social health.' },
                  { id: 'ambition', label: 'Ambition', icon: Trophy, color: 'bg-amber-500', description: 'Goals, career, and personal drive.' },
                  { id: 'intellect', label: 'Intellect', icon: Languages, color: 'bg-blue-500', description: 'Knowledge, skills, and mental growth.' },
                ].map((stat) => {
                  const value = profile?.stats?.[stat.id as keyof typeof profile.stats] || 10;
                  return (
                    <div key={stat.id} className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${stat.color} text-zinc-950`}>
                            <stat.icon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-lg">{stat.label}</h3>
                            <p className="text-xs text-zinc-500">{stat.description}</p>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-xl">{value}%</span>
                      </div>
                      <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${value}%` }}
                          className={`h-full ${stat.color} shadow-[0_0_10px_rgba(0,0,0,0.5)]`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-6 bg-emerald-500/5 border border-emerald-500/20 rounded-3xl">
                <p className="text-sm text-zinc-400 text-center italic">
                  "Your character is built through daily actions. Every workout increases Physical and Discipline. Use the AI coach to find ways to grow other areas."
                </p>
              </div>

              <button 
                onClick={() => setShowProgress(false)}
                className="w-full bg-zinc-900 text-zinc-400 font-bold py-4 rounded-2xl hover:bg-zinc-800 transition-colors"
              >
                Back to Training
              </button>
            </motion.div>
          ) : showRunning ? (
            <motion.div 
              key="running"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-5xl mx-auto space-y-8"
            >
              <div className="flex items-center gap-3">
                <Footprints className="w-8 h-8 text-emerald-500" />
                <h2 className="text-3xl font-bold tracking-tight">Running Tracker</h2>
              </div>

              {isTrackingRun ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 h-[400px] sm:h-[500px] w-full bg-zinc-900 rounded-3xl border border-zinc-800 overflow-hidden relative shadow-2xl">
                    {lastPosition ? (
                      <MapContainer 
                        center={[lastPosition.lat, lastPosition.lng]} 
                        zoom={16} 
                        scrollWheelZoom={false}
                        zoomControl={false}
                        className="h-full w-full"
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <Polyline 
                          positions={runPath} 
                          color="#10b981" 
                          weight={5} 
                          opacity={0.8}
                        />
                        <CircleMarker 
                          center={[lastPosition.lat, lastPosition.lng]} 
                          radius={8}
                          fillColor="#10b981"
                          color="#fff"
                          weight={2}
                          fillOpacity={1}
                        />
                        <MapUpdater center={[lastPosition.lat, lastPosition.lng]} />
                      </MapContainer>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
                      <div className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 text-center">
                        <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Distance</p>
                        <p className="text-4xl font-black text-emerald-500">{runDistance.toFixed(2)}</p>
                        <p className="text-xs text-zinc-500 mt-1">Kilometers</p>
                      </div>
                      <div className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 text-center">
                        <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Time</p>
                        <p className="text-4xl font-black text-zinc-100">
                          {Math.floor(runDuration / 60)}:{String(runDuration % 60).padStart(2, '0')}
                        </p>
                        <p className="text-xs text-zinc-500 mt-1">Min:Sec</p>
                      </div>
                    </div>

                    <div className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 flex items-center justify-center gap-4">
                      <Navigation className="w-5 h-5 text-emerald-500 animate-pulse" />
                      <span className="text-sm font-medium text-zinc-400">Tracking your location...</span>
                    </div>

                    <button 
                      onClick={handleStopRun}
                      className="w-full bg-red-500 text-white font-bold py-5 rounded-2xl hover:bg-red-400 shadow-lg shadow-red-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                    >
                      <Square className="w-6 h-6 fill-current" />
                      Stop Run
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="p-8 bg-zinc-900 rounded-3xl border border-zinc-800 text-center space-y-6 flex flex-col justify-center">
                    <div className="w-24 h-24 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto">
                      <Footprints className="w-12 h-12 text-emerald-500" />
                    </div>
                    <div>
                      <h3 className="text-3xl font-bold">Ready for a run?</h3>
                      <p className="text-zinc-500 mt-2">Track your distance, pace, and earn AP.</p>
                    </div>
                    <button 
                      onClick={handleStartRun}
                      className="w-full bg-emerald-500 text-zinc-950 font-bold py-5 rounded-2xl hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                    >
                      <Play className="w-6 h-6 fill-current" />
                      Start Tracking
                    </button>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500">Recent Runs</h3>
                    <div className="max-h-[400px] overflow-y-auto pr-2 space-y-4 custom-scrollbar">
                      {runs.length === 0 ? (
                        <div className="p-12 bg-zinc-900/50 rounded-3xl border border-zinc-800 text-center">
                          <p className="text-zinc-500 text-sm">No runs recorded yet.</p>
                        </div>
                      ) : (
                        runs.map((run) => (
                          <div key={run.id} className="p-5 bg-zinc-900 rounded-2xl border border-zinc-800 flex justify-between items-center hover:border-emerald-500/30 transition-colors">
                            <div className="flex items-center gap-4">
                              <div className="p-2 bg-zinc-800 rounded-lg">
                                <Footprints className="w-5 h-5 text-zinc-400" />
                              </div>
                              <div>
                                <p className="font-bold">{run.distance.toFixed(2)} km</p>
                                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">
                                  {new Date(run.date).toLocaleDateString()} • {run.pace.toFixed(2)} min/km
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-emerald-500">+{run.pointsEarned} AP</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              <button 
                onClick={() => setShowRunning(false)}
                className="w-full bg-zinc-900 text-zinc-400 font-bold py-4 rounded-2xl hover:bg-zinc-800 transition-colors"
              >
                Back to Training
              </button>
            </motion.div>
          ) : showHistory ? (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              <div className="flex items-center gap-3">
                <History className="w-8 h-8 text-emerald-500" />
                <h2 className="text-3xl font-bold tracking-tight">Workout History</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {history.length === 0 ? (
                  <div className="col-span-full text-center py-12 bg-zinc-900 rounded-3xl border border-zinc-800">
                    <p className="text-zinc-500">No workouts recorded yet. Let's get moving!</p>
                  </div>
                ) : (
                  history.map((item) => (
                    <div key={item.id} className="p-5 bg-zinc-900 rounded-2xl border border-zinc-800 flex justify-between items-center hover:border-emerald-500/30 transition-colors">
                      <div className="space-y-1">
                        <p className="font-bold text-lg">{item.title}</p>
                        <p className="text-xs text-zinc-500">
                          {new Date(item.date).toLocaleDateString()} • {item.duration} min
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-emerald-500">+{item.pointsEarned} AP</p>
                        <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">{item.energy}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <button 
                onClick={() => setShowHistory(false)}
                className="w-full bg-zinc-900 text-zinc-400 font-bold py-4 rounded-2xl hover:bg-zinc-800 transition-colors"
              >
                Back to Training
              </button>
            </motion.div>
          ) : !workout ? (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-12"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2">
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tighter">Welcome back, <span className="text-emerald-500">{profile?.displayName?.split(' ')[0]}</span></h2>
                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-zinc-500 text-sm sm:text-base">
                    <p>You've completed <span className="text-zinc-100 font-bold">{profile?.completedDays}</span> days.</p>
                    <div className="flex items-center gap-1.5 text-orange-500 font-bold">
                      <Flame className="w-5 h-5" />
                      <span>{profile?.streak || 0} Day Streak</span>
                    </div>
                    {bmi && (
                      <div className="flex items-center gap-1.5 text-emerald-500 font-bold">
                        <Zap className="w-5 h-5" />
                        <span>BMI: {bmi}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <button onClick={() => setShowRunning(true)} className="flex-1 sm:flex-none px-6 py-3 bg-zinc-900 rounded-2xl border border-zinc-800 font-bold hover:bg-zinc-800 transition-all flex items-center justify-center gap-2">
                    <Footprints className="w-5 h-5 text-emerald-500" />
                    Run
                  </button>
                  <button onClick={() => setShowHistory(true)} className="flex-1 sm:flex-none px-6 py-3 bg-zinc-900 rounded-2xl border border-zinc-800 font-bold hover:bg-zinc-800 transition-all flex items-center justify-center gap-2">
                    <History className="w-5 h-5 text-emerald-500" />
                    History
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-10">
                  <section className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold tracking-tight">How are you feeling?</h3>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { id: EnergyLevel.TIRED, label: 'Tired', icon: Coffee, color: 'text-amber-500' },
                        { id: EnergyLevel.NORMAL, label: 'Normal', icon: Zap, color: 'text-emerald-500' },
                        { id: EnergyLevel.ENERGIZED, label: 'Energized', icon: Flame, color: 'text-orange-500' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          onClick={() => setEnergy(lvl.id)}
                          className={`flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all ${
                            energy === lvl.id 
                              ? 'bg-zinc-900 border-emerald-500/50 ring-1 ring-emerald-500/50' 
                              : 'bg-zinc-950 border-zinc-900 hover:border-zinc-800'
                          }`}
                        >
                          <lvl.icon className={`w-6 h-6 ${lvl.color}`} />
                          <span className="text-xs font-bold uppercase tracking-widest">{lvl.label}</span>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold tracking-tight">Daily Training</h3>
                    </div>
                    <div className="space-y-4">
                      <button 
                        onClick={handleGenerateWorkout}
                        disabled={loading}
                        className="w-full bg-emerald-500 text-zinc-950 font-black py-6 rounded-3xl hover:bg-emerald-400 transition-all active:scale-[0.98] flex items-center justify-center gap-4 disabled:opacity-50 shadow-xl shadow-emerald-500/20"
                      >
                        {loading ? (
                          <Loader2 className="w-8 h-8 animate-spin" />
                        ) : (
                          <>
                            <span className="text-lg uppercase tracking-widest">Generate Today's Plan</span>
                            <ChevronRight className="w-6 h-6" />
                          </>
                        )}
                      </button>

                      <button 
                        onClick={handleRestDay}
                        disabled={loading}
                        className="w-full bg-zinc-900 text-zinc-400 font-bold py-5 rounded-3xl border border-zinc-800 hover:bg-zinc-800 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                      >
                        <Coffee className="w-5 h-5" />
                        <span className="uppercase tracking-widest text-sm">Take a Rest Day</span>
                      </button>
                    </div>
                  </section>

                  <section className="space-y-6">
                    <h3 className="text-xl font-bold tracking-tight">Quick Actions</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <button onClick={() => setShowLeaderboard(true)} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col items-center gap-3 hover:bg-zinc-800 transition-all">
                        <Trophy className="w-6 h-6 text-amber-500" />
                        <span className="text-xs font-bold uppercase tracking-widest">Global</span>
                      </button>
                      <button onClick={() => setShowAchievements(true)} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col items-center gap-3 hover:bg-zinc-800 transition-all">
                        <Medal className="w-6 h-6 text-emerald-500" />
                        <span className="text-xs font-bold uppercase tracking-widest">Badges</span>
                      </button>
                      <button onClick={() => setShowProgress(true)} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col items-center gap-3 hover:bg-zinc-800 transition-all">
                        <Zap className="w-6 h-6 text-blue-500" />
                        <span className="text-xs font-bold uppercase tracking-widest">Stats</span>
                      </button>
                      <button onClick={() => setShowSettings(true)} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col items-center gap-3 hover:bg-zinc-800 transition-all">
                        <Settings2 className="w-6 h-6 text-zinc-500" />
                        <span className="text-xs font-bold uppercase tracking-widest">Settings</span>
                      </button>
                    </div>
                  </section>
                </div>

                <aside className="space-y-8">
                  {dailyChallenge && (
                    <div className="p-6 bg-emerald-500 text-zinc-950 rounded-3xl space-y-4 shadow-xl shadow-emerald-500/20 relative overflow-hidden group">
                      <div className="absolute -right-4 -top-4 opacity-20 group-hover:scale-110 transition-transform">
                        <Star className="w-24 h-24 fill-current" />
                      </div>
                      <div className="relative">
                        <div className="flex items-center gap-2 mb-2">
                          <Zap className="w-5 h-5 fill-current" />
                          <span className="text-xs font-black uppercase tracking-widest">Daily Challenge</span>
                        </div>
                        <p className="font-bold text-lg leading-tight">{dailyChallenge}</p>
                        <button 
                          disabled={challengeCompleted}
                          onClick={() => handleCompleteChallenge()}
                          className={`mt-4 w-full py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all ${challengeCompleted ? 'bg-zinc-950/20 text-zinc-950/50 cursor-not-allowed' : 'bg-zinc-950 text-emerald-500 hover:bg-zinc-900 active:scale-95'}`}
                        >
                          {challengeCompleted ? 'Completed' : 'Claim 50 AP'}
                        </button>
                      </div>
                    </div>
                  )}

                  {recoveryTip && (
                    <div className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 space-y-4">
                      <div className="flex items-center gap-2 text-zinc-500">
                        <Coffee className="w-5 h-5" />
                        <span className="text-xs font-bold uppercase tracking-widest">Recovery Tip</span>
                      </div>
                      <p className="text-sm text-zinc-300 leading-relaxed italic">"{recoveryTip}"</p>
                    </div>
                  )}

                  <div className="p-6 bg-zinc-900 rounded-3xl border border-zinc-800 space-y-6">
                    <h4 className="text-sm font-bold uppercase tracking-widest text-zinc-500">Your Stats</h4>
                    <div className="space-y-4">
                      {[
                        { label: 'Physical', value: profile?.stats?.physical || 0, color: 'bg-emerald-500' },
                        { label: 'Discipline', value: profile?.stats?.discipline || 0, color: 'bg-blue-500' },
                        { label: 'Ambition', value: profile?.stats?.ambition || 0, color: 'bg-amber-500' },
                      ].map((stat) => (
                        <div key={stat.label} className="space-y-2">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-zinc-400">{stat.label}</span>
                            <span>{stat.value}%</span>
                          </div>
                          <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${stat.value}%` }}
                              className={`h-full ${stat.color}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="workout"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-12 pb-32"
            >
              <div className="flex items-center justify-between">
                <button 
                  onClick={() => setWorkout(null)}
                  className="flex items-center gap-2 text-zinc-500 hover:text-zinc-300 transition-colors group"
                >
                  <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                  <span className="font-bold uppercase tracking-widest text-xs">Exit Training</span>
                </button>
                <div className="flex items-center gap-2 px-4 py-2 bg-zinc-900 rounded-full border border-zinc-800">
                  <Timer className="w-4 h-4 text-emerald-500" />
                  <span className="text-sm font-black tracking-widest">{workout.duration} MIN</span>
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tighter leading-none uppercase">{workout.title}</h2>
                <div className="flex flex-wrap gap-2">
                  {workout.tips.map((tip, i) => (
                    <span key={i} className="text-[10px] sm:text-xs bg-emerald-500/10 text-emerald-500 px-3 py-1.5 rounded-full font-black uppercase tracking-widest border border-emerald-500/20">
                      {tip}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8 space-y-12">
                  <section className="space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-zinc-900" />
                      <h3 className="text-xs font-black text-zinc-500 uppercase tracking-[0.3em]">Main Phase</h3>
                      <div className="h-px flex-1 bg-zinc-900" />
                    </div>
                    <div className="grid grid-cols-1 gap-6">
                      {workout.main.map((ex, i) => (
                        <div key={i} className="group relative p-8 bg-zinc-900 rounded-[2rem] border border-zinc-800 hover:border-emerald-500/30 transition-all hover:shadow-2xl hover:shadow-emerald-500/5">
                          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
                            <div>
                              <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-1 block">Exercise {i + 1}</span>
                              <h4 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">{ex.exercise}</h4>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                              <a 
                                href={ex.youtubeUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="flex-1 sm:flex-none flex items-center justify-center gap-2 text-[10px] font-black text-red-500 bg-red-500/10 px-4 py-2 rounded-xl hover:bg-red-500/20 transition-colors uppercase tracking-widest border border-red-500/20"
                              >
                                <Youtube className="w-4 h-4" />
                                Watch
                              </a>
                              <button 
                                onClick={() => handleExplainInBangla(ex.exercise)}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-2 text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-4 py-2 rounded-xl hover:bg-emerald-500/20 transition-colors uppercase tracking-widest border border-emerald-500/20"
                              >
                                <Languages className="w-4 h-4" />
                                বাংলা
                              </button>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-8">
                            <div className="space-y-1">
                              <p className="text-[10px] text-zinc-500 uppercase font-black tracking-[0.2em]">Sets</p>
                              <p className="text-3xl font-black text-zinc-100">{ex.sets}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] text-zinc-500 uppercase font-black tracking-[0.2em]">Reps</p>
                              <p className="text-3xl font-black text-zinc-100">{ex.reps}</p>
                            </div>
                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-zinc-500 uppercase font-black tracking-[0.2em]">Rest</p>
                              <p className="text-3xl font-black text-emerald-500">{ex.rest}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="lg:col-span-4 space-y-12">
                  <section className="space-y-6">
                    <h3 className="text-xs font-black text-zinc-500 uppercase tracking-[0.3em] flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                      Warm-up
                    </h3>
                    <div className="space-y-3">
                      {workout.warmup.map((item, i) => (
                        <div key={i} className="flex items-start gap-4 p-5 bg-zinc-900/30 rounded-2xl border border-zinc-900/50 group hover:bg-zinc-900/50 transition-all">
                          <div className="w-6 h-6 rounded-lg bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-500 group-hover:text-blue-500 transition-colors">
                            {i + 1}
                          </div>
                          <p className="text-zinc-400 text-sm font-medium leading-relaxed">{item}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-6">
                    <h3 className="text-xs font-black text-zinc-500 uppercase tracking-[0.3em] flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-orange-500" />
                      Cooldown
                    </h3>
                    <div className="space-y-3">
                      {workout.cooldown.map((item, i) => (
                        <div key={i} className="flex items-start gap-4 p-5 bg-zinc-900/30 rounded-2xl border border-zinc-900/50 group hover:bg-zinc-900/50 transition-all">
                          <div className="w-6 h-6 rounded-lg bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-500 group-hover:text-orange-500 transition-colors">
                            {i + 1}
                          </div>
                          <p className="text-zinc-400 text-sm font-medium leading-relaxed">{item}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>

              <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-zinc-950 via-zinc-950/90 to-transparent z-30">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row gap-4">
                  <button 
                    onClick={() => {
                      const adj = prompt("How should we adjust the workout?");
                      if (adj) handleModifyWorkout(adj);
                    }}
                    className="flex-1 bg-zinc-900 text-zinc-100 font-black py-5 rounded-2xl border border-zinc-800 hover:bg-zinc-800 transition-all flex items-center justify-center gap-3 uppercase tracking-widest text-sm"
                  >
                    <RotateCcw className="w-5 h-5 text-emerald-500" />
                    Adjust Plan
                  </button>
                  <button 
                    onClick={handleCompleteWorkout}
                    className="flex-[2] bg-emerald-500 text-zinc-950 font-black py-5 rounded-2xl hover:bg-emerald-400 transition-all flex items-center justify-center gap-3 shadow-2xl shadow-emerald-500/20 uppercase tracking-widest text-sm"
                  >
                    <CheckCircle2 className="w-6 h-6" />
                    Finish Session
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Chat Button */}
      <button 
        onClick={() => setShowChat(true)}
        className="fixed bottom-24 right-6 p-4 bg-emerald-500 text-zinc-950 rounded-full shadow-2xl shadow-emerald-500/40 hover:scale-110 transition-transform z-20"
      >
        <MessageSquare className="w-6 h-6" />
      </button>

      {/* Chat Modal */}
      <AnimatePresence>
        {showChat && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 lg:p-12">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full h-full sm:max-w-2xl sm:h-[80vh] bg-zinc-950 sm:rounded-[2.5rem] sm:border border-zinc-900 shadow-2xl flex flex-col overflow-hidden"
            >
              <header className="p-6 sm:p-8 border-b border-zinc-900 flex justify-between items-center bg-zinc-950/50 backdrop-blur-xl">
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-emerald-500 rounded-2xl text-zinc-950">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight">Zurve AI Coach</h2>
                    <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Online • Ready to help</p>
                  </div>
                </div>
                <button onClick={() => setShowChat(false)} className="p-3 hover:bg-zinc-900 rounded-2xl transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 custom-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-50">
                    <div className="p-6 bg-zinc-900 rounded-full">
                      <Zap className="w-12 h-12 text-emerald-500" />
                    </div>
                    <div className="max-w-xs">
                      <p className="font-bold text-lg">How can I help you today?</p>
                      <p className="text-sm">Ask me about exercises, nutrition, or motivation!</p>
                    </div>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl font-medium text-sm leading-relaxed ${
                      msg.role === 'user' 
                        ? 'bg-emerald-500 text-zinc-950 rounded-tr-none' 
                        : 'bg-zinc-900 text-zinc-100 rounded-tl-none border border-zinc-800'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-zinc-900 p-4 rounded-2xl rounded-tl-none border border-zinc-800">
                      <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="p-6 sm:p-8 border-t border-zinc-900 bg-zinc-950/50 backdrop-blur-xl">
                <div className="relative">
                  <input 
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Type your message..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:border-emerald-500/50 transition-all font-medium"
                  />
                  <button 
                    onClick={handleSendMessage}
                    disabled={!chatInput.trim() || chatLoading}
                    className="absolute right-2 top-2 p-3 bg-emerald-500 text-zinc-950 rounded-xl hover:bg-emerald-400 transition-all disabled:opacity-50 disabled:hover:bg-emerald-500"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.div>
            <div className="absolute inset-0 -z-10 bg-zinc-950/80 backdrop-blur-sm hidden sm:block" onClick={() => setShowChat(false)} />
          </div>
        )}
      </AnimatePresence>

      {/* Bangla Explanation Modal */}
      <AnimatePresence>
        {explainingExercise && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-zinc-950/90 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-zinc-900 w-full max-w-md rounded-3xl border border-zinc-800 p-8 space-y-6 shadow-2xl"
            >
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h3 className="text-2xl font-bold">{explainingExercise}</h3>
                  <p className="text-xs text-emerald-500 font-bold uppercase tracking-widest">AI Explanation (Bangla)</p>
                </div>
                <button onClick={() => setExplainingExercise(null)} className="p-2 hover:bg-zinc-800 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="min-h-[100px] flex items-center justify-center text-zinc-300 leading-relaxed text-lg">
                {!banglaExplanation ? (
                  <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                ) : (
                  <p>{banglaExplanation}</p>
                )}
              </div>
              <button 
                onClick={() => setExplainingExercise(null)}
                className="w-full bg-emerald-500 text-zinc-950 font-bold py-4 rounded-2xl hover:bg-emerald-400 transition-colors"
              >
                Got it!
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SEO Footer */}
      <footer className="bg-zinc-900 border-t border-zinc-800 py-16 px-6 mt-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <img src="/logo-transparent.png" className="w-8 h-8 object-contain" alt="Zurve" />
              <span className="text-2xl font-black tracking-tighter uppercase">Zurve</span>
            </div>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Zurve is the ultimate AI-powered home fitness evolution. We provide personalized bodyweight workouts, real-time AI coaching, and exercise explanations in Bangla. Be Fit Be Strong with Zurve.
            </p>
            <div className="flex items-center gap-4">
              <button onClick={handleShare} className="p-2 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors" title="Share App">
                <Share2 className="w-5 h-5 text-emerald-500" />
              </button>
              <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="p-2 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors" title="YouTube">
                <Youtube className="w-5 h-5 text-red-500" />
              </a>
              <a href="https://zurve.farhadurrahman.top/" className="p-2 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors" title="Website">
                <Globe className="w-5 h-5 text-blue-500" />
              </a>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-lg font-bold uppercase tracking-widest text-emerald-500">Quick Links</h4>
            <ul className="space-y-3 text-sm font-medium text-zinc-400">
              <li><button onClick={() => { setShowRunning(false); setShowLeaderboard(false); setWorkout(null); setShowHistory(false); setShowAchievements(false); setShowProgress(false); }} className="hover:text-white transition-colors">Home Dashboard</button></li>
              <li><button onClick={() => setShowRunning(true)} className="hover:text-white transition-colors">Running Tracker</button></li>
              <li><button onClick={() => setShowLeaderboard(true)} className="hover:text-white transition-colors">Global Leaderboard</button></li>
              <li><button onClick={() => setShowHistory(true)} className="hover:text-white transition-colors">Workout History</button></li>
              <li><button onClick={() => setShowAchievements(true)} className="hover:text-white transition-colors">Achievements</button></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-6">
            <h4 className="text-lg font-bold uppercase tracking-widest text-emerald-500">About Zurve AI Fitness</h4>
            <div className="prose prose-invert prose-sm max-w-none text-zinc-400 space-y-4">
              <p>
                Zurve is more than just a workout app; it's your personal AI fitness coach that lives in your pocket. Designed for the modern individual who values both efficiency and effectiveness, Zurve leverages cutting-edge artificial intelligence to deliver a training experience that was once only possible with a high-priced personal trainer.
              </p>
              <p>
                Our mission is simple: to help you <strong>Be Fit and Be Strong</strong> without the need for expensive gym memberships or bulky equipment. Every workout plan generated by Zurve is unique, taking into account your current fitness level, your specific goals (whether it's fat loss, muscle gain, or general health), and even your daily energy levels.
              </p>
              <p>
                One of the standout features of Zurve is our commitment to accessibility. We understand that proper form is crucial for safety and results, which is why we provide detailed exercise explanations in Bangla. This ensures that our community in Bangladesh and beyond can train with confidence and precision.
              </p>
              <p>
                Whether you're a beginner taking your first steps into fitness or an intermediate athlete looking to break through a plateau, Zurve adapts to you. Our running tracker, global leaderboard, and achievement system keep you motivated and engaged throughout your journey. Join thousands of others who are transforming their lives with the power of AI.
              </p>
              <div className="flex flex-wrap gap-4 pt-4">
                <a href="https://www.who.int/news-room/fact-sheets/detail/physical-activity" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs font-bold text-emerald-500 hover:underline">
                  <ExternalLink className="w-3 h-3" /> WHO Physical Activity Guidelines
                </a>
                <a href="https://www.healthline.com/health/fitness-exercise/bodyweight-exercises" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs font-bold text-emerald-500 hover:underline">
                  <ExternalLink className="w-3 h-3" /> Benefits of Bodyweight Training
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-16 pt-8 border-t border-zinc-800 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">
          <p>© 2026 Zurve Fitness. All rights reserved.</p>
          <div className="flex items-center gap-2">
            Made with <Heart className="w-3 h-3 text-red-500 fill-red-500" /> for the Global Fitness Community
          </div>
        </div>
      </footer>
    </div>
  );
}
