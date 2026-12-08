export interface Question {
  text: string;
  options: string[];
  answer: number; // 0-based index of correct option
  explanation?: string;
  section?: string;
}

export interface Paper {
  id: string;
  title: string;
  durationMins: number;
  marksCorrect: number;
  marksWrong: number; // positive number, deducted per wrong answer
  questions: Question[];
  createdAt: number;
}

export interface Attempt {
  paperId: string;
  answers: (number | null)[];
  visited: boolean[];
  marked: boolean[];
  timeSpent: number[]; // seconds per question
  current: number;
  endsAt: number; // epoch ms
  startedAt: number;
}

export interface Result {
  id: string;
  paperId: string;
  paperTitle: string;
  finishedAt: number;
  answers: (number | null)[];
  timeSpent: number[];
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  skipped: number;
  durationUsedSecs: number;
  snapshot: Paper; // paper as it was when attempted
}
