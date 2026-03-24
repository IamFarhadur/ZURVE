export enum FitnessLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate'
}

export enum Goal {
  FAT_LOSS = 'fat loss',
  MUSCLE_GAIN = 'muscle gain',
  FITNESS = 'fitness'
}

export enum EnergyLevel {
  TIRED = 'tired',
  NORMAL = 'normal',
  ENERGIZED = 'energized'
}

export interface LifeStats {
  physical: number;
  discipline: number;
  relationship: number;
  ambition: number;
  intellect: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  age: number;
  weight: number;
  height: number; // in cm
  goal: Goal;
  level: FitnessLevel;
  time: number; // in minutes
  equipment: string;
  points: number;
  completedDays: number;
  streak: number;
  bestStreak: number;
  lastWorkoutAt?: string;
  achievements: string[];
  stats: LifeStats;
  totalDistance?: number; // in km
  totalRuns?: number;
}

export interface RunSession {
  id?: string;
  uid: string;
  date: string;
  distance: number; // in km
  duration: number; // in minutes
  pace: number; // min/km
  pointsEarned: number;
}

export interface WorkoutPlan {
  title: string;
  warmup: string[];
  main: {
    exercise: string;
    sets: number;
    reps: string;
    rest: string;
    youtubeUrl: string; // Added for video tutorials
  }[];
  cooldown: string[];
  tips: string[];
  duration: number;
}

export interface WorkoutHistory {
  id?: string;
  uid: string;
  title: string;
  date: string;
  duration: number;
  pointsEarned: number;
  energy: EnergyLevel;
}
