import type { Zone } from '@/data/catalog';
import type { LanguageChoice } from '@/i18n';

export type Objective = 'muscle' | 'force' | 'poids' | 'forme' | 'bienetre';

export type SetEntry = {
  id: string;
  kind: 'warmup' | 'work';
  kg: number | null;
  reps: number | null;
  seconds: number | null;
  /** Pente, résistance ou niveau de la machine. Absent des anciennes séances. */
  setting?: number | null;
  done: boolean;
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  mode: 'reps' | 'time';
  restSec: number;
  sets: SetEntry[];
};

export type Workout = {
  id: string;
  title: string;
  startedAt: number;
  endedAt: number;
  exercises: WorkoutExercise[];
  /** Séance volontairement allégée : ses charges ne servent pas de référence ensuite. */
  eased?: boolean;
};

export type ActiveWorkout = Omit<Workout, 'endedAt'> & {
  rest: { endsAt: number; totalSec: number } | null;
  /** Chronomètre en cours sur une série mesurée en temps. */
  stopwatch: { setId: string; startedAt: number } | null;
  /** Séance passée affichée comme adversaire. */
  ghost?: GhostPick | null;
  /** Heure de validation des séries et leur durée si elles en ont une. Sert à repérer une durée fausse, jamais envoyé. */
  marks?: { at: number; sec: number }[];
  /** Commencée sans programme. */
  free?: boolean;
};

export type GhostPick = 'avant' | 'derniere' | 'record';

export type Routine = {
  id: string;
  name: string;
  exercises: { exerciseId: string; sets: number; reps: number; restSec: number }[];
};

export type Goal = {
  id: string;
  createdAt: number;
  /** Date limite au format AAAA-MM-JJ. */
  deadline: string | null;
} & (
  | { type: 'lift'; exerciseId: string; target: number; start: number }
  | { type: 'sessions'; target: number }
  | { type: 'volume'; target: number }
  | { type: 'bodyweight'; target: number; start: number }
);

export type BodyWeight = { date: string; kg: number };

export type Level = 1 | 2 | 3;
/** Réponses données avant une séance. 1 est la plus basse, 3 la plus haute. */
export type Check = { date: string; sleep: Level; energy: Level; sore: Level; zones: Zone[] };

/** Vacances, blessure, examens. `to` est le dernier jour inclus, `null` tant que la pause court. */
export type Pause = { id: string; from: string; to: string | null };

/** Bloc de 12 semaines autour d'un exercice. `start` est un lundi. */
export type Season = { id: string; exerciseId: string; start: number; startKg: number; endedAt: number | null };

export type TweakKind = 'leger' | 'variante' | 'souffle';
/** Changement temporaire choisi pour débloquer un exercice. */
export type Tweak = { exerciseId: string; kind: TweakKind; from: number; until: number; swap: string | null };

export type TimeOfDay = { hour: number; minute: number };
export type SessionPick = { type: 'auto' } | { type: 'program'; id: string } | { type: 'routine'; id: string };
/** Habitude d'entraînement : un jour de la semaine (0 pour lundi), son heure et sa séance. */
export type TrainingDay = { weekday: number; time: TimeOfDay; pick: SessionPick };
/** Choix fait pour une date : son heure, ou `null` si la séance est retirée ce jour-là. */
export type DaySlot = { date: string; time: TimeOfDay | null };

export type RestKind = 'marche' | 'etirement' | 'sommeil';
export type RestDay = { date: string; kind: RestKind };

export type DayMode = 'seance' | 'debut' | 'reprise' | 'leger' | 'semaine' | 'enchaine' | 'fatigue' | 'prevu' | 'pause';
export type QuestKind =
  | 'seance' | 'series' | 'exercices' | 'minutes' | 'volume' | 'etirement' | 'libre' | 'cardio' | 'lourd' | 'longues'
  | 'zone' | 'objectif' | 'repos' | 'marche' | 'meteo' | 'soiree';
/** `arg` précise la zone ou l'exercice visé. */
export type DailyQuest = { kind: QuestKind; target: number; coins: number; arg?: string };
/** Défis d'une journée, gardés pour que changer de réglages ne réécrive pas les jetons déjà gagnés. */
export type DayPlan = { date: string; mode: DayMode; quests: DailyQuest[] };

export type Purchase = { id: string; item: string; price: number; at: number };
/** Jetons gagnés avec les autres. `id` empêche de les compter deux fois. */
export type Bonus = { id: string; coins: number; at: number };
export type Bet = { id: string; amount: number; target: number; at: number; deadline: string };

/** `auto` suit le réglage du téléphone. */
export type ThemeChoice = 'auto' | 'light' | 'dark';

export type Settings = {
  theme: ThemeChoice;
  /** Langue de l'application, `auto` pour suivre celle du téléphone. */
  language: LanguageChoice;
  onboarded: boolean;
  objective: Objective;
  weeklyTarget: number;
  /** Objectifs successifs, du plus ancien au plus récent : changer d'objectif ne réécrit pas le passé. */
  weeklyTargets: { from: number; target: number }[];
  /** Rappel quand aucune séance n'a eu lieu depuis deux jours. */
  reminders: boolean;
  /** Heure du bilan du matin, `null` s'il est coupé. */
  morning: TimeOfDay | null;
  /** Rappel de la soirée de récupération. */
  eveningReminder: boolean;
  /** Bilan de la semaine, le dimanche soir. */
  weeklyReview: boolean;
  /** Idée d'inviter un ami, une fois par mois. */
  inviteReminder: boolean;
  /** Propose de temps en temps de noter l'app dans le magasin. */
  reviewPrompt: boolean;
  /** L'accord du téléphone a déjà été demandé : on ne le redemande pas à chaque ouverture. */
  notificationsAsked?: boolean;
  /** Poids de la barre, compris dans les charges notées. 0 : la barre n'est pas comptée. */
  barKg: number;
  /** Couleur des disques gagnés, achetée dans la boutique. */
  plates: string;
};

export type Meal = { id: string; date: string; at: number; name: string; protein: number; kcal: number | null };
export type FoodSettings = { proteinGoal: number | null; showKcal: boolean };

/** `apres-seance` suit la séance du jour au lieu d'une heure fixe. */
export type SupplementWhen = { type: 'heure'; hour: number; minute: number } | { type: 'apres-seance' };
export type Supplement = {
  id: string; name: string; dose: string; when: SupplementWhen;
  /** Doses restantes dans le pot, si la personne veut être prévenue avant la fin. */
  stock: number | null;
};
export type Intake = { supplementId: string; date: string; at: number };

export type Waist = { date: string; cm: number };
export type Evening = { date: string; note: string };

export type Pose = 'face' | 'profil' | 'dos';
/** `file` est un nom de fichier dans le dossier privé de l'application. */
export type Photo = { id: string; date: string; pose: Pose; file: string };

/** Mesures du jour lues sur la montre ou le téléphone, jamais envoyées. */
export type HealthDay = { date: string; steps: number | null; sleepMin: number | null; restingHr: number | null };

/** Photo de profil : `file` sur ce téléphone, `path` en ligne. L'un des deux peut manquer. */
export type Portrait = { file: string | null; path: string | null };
