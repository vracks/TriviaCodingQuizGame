import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface TopicResponse {
  id: number;
  slug: string;
  displayName: string;
  icon: string;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
}

export interface StartQuizRequest {
  topicId: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionCount: number;
}

export interface QuestionResponse {
  questionId: number;
  questionIndex: number;
  totalQuestions: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  difficulty: string;
  timeLimit: number;
}

export interface AnswerResultResponse {
  correct: boolean;
  correctOption: string;
  explanation: string;
  pointsEarned: number;
  totalScore: number;
  streak: number;
}

export interface QuizResultResponse {
  sessionId: string;
  topicName: string;
  difficulty: string;
  totalQuestions: number;
  correctAnswers: number;
  totalScore: number;
  maxStreak: number;
  answers: AnswerSummary[];
}

export interface AnswerSummary {
  questionIndex: number;
  questionText: string;
  selectedOption: string;
  correctOption: string;
  correct: boolean;
  points: number;
  explanation: string;
}

export interface DailyChallengeResponse {
  challengeId: number;
  topicName: string;
  difficulty: string;
  questionCount: number;
  alreadyCompleted: boolean;
  currentStreak: number;
  bestStreak: number;
}

export interface DailyChallengeResultResponse {
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  currentStreak: number;
  bestStreak: number;
  topicName: string;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  totalPages: number;
  currentPage: number;
}

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  score: number;
  gamesPlayed: number;
  eloRating: number;
}

export interface MyRankResponse {
  globalRank: number;
  weeklyRank: number;
  globalScore: number;
  weeklyScore: number;
}

export interface ProfileResponse {
  guestId: string;
  nickname: string;
  eloRating: number;
  gamesPlayed: number;
  gamesWon: number;
  totalScore: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  getCategories(): Observable<TopicResponse[]> {
    return this.http.get<TopicResponse[]>('/api/v1/categories');
  }

  startQuiz(request: StartQuizRequest): Observable<{ sessionId: string }> {
    return this.http.post<{ sessionId: string }>('/api/v1/quiz-sessions', request);
  }

  getCurrentQuestion(sessionId: string): Observable<QuestionResponse> {
    return this.http.get<QuestionResponse>(`/api/v1/quiz-sessions/${sessionId}/questions/current`);
  }

  submitAnswer(sessionId: string, selectedOption: string, responseMs: number): Observable<AnswerResultResponse> {
    return this.http.post<AnswerResultResponse>(`/api/v1/quiz-sessions/${sessionId}/answers`, {
      selectedOption,
      responseMs,
    });
  }

  getQuizResults(sessionId: string): Observable<QuizResultResponse> {
    return this.http.get<QuizResultResponse>(`/api/v1/quiz-sessions/${sessionId}/results`);
  }

  // Daily Challenge
  getDailyChallenge(): Observable<DailyChallengeResponse> {
    return this.http.get<DailyChallengeResponse>('/api/v1/daily-challenge');
  }

  startDailyChallenge(): Observable<{ sessionId: string }> {
    return this.http.post<{ sessionId: string }>('/api/v1/daily-challenge/start', {});
  }

  getDailyChallengeQuestion(): Observable<QuestionResponse> {
    return this.http.get<QuestionResponse>('/api/v1/daily-challenge/questions/current');
  }

  submitDailyChallengeAnswer(selectedOption: string, responseMs: number): Observable<AnswerResultResponse> {
    return this.http.post<AnswerResultResponse>('/api/v1/daily-challenge/answers', { selectedOption, responseMs });
  }

  getDailyChallengeResults(): Observable<DailyChallengeResultResponse> {
    return this.http.get<DailyChallengeResultResponse>('/api/v1/daily-challenge/results');
  }

  // Leaderboard
  getLeaderboard(scope: string, page = 0, size = 20, topicSlug?: string): Observable<LeaderboardResponse> {
    let url = `/api/v1/leaderboards?scope=${scope}&page=${page}&size=${size}`;
    if (topicSlug) url += `&topicSlug=${topicSlug}`;
    return this.http.get<LeaderboardResponse>(url);
  }

  getMyRank(): Observable<MyRankResponse> {
    return this.http.get<MyRankResponse>('/api/v1/leaderboards/me');
  }

  // Profile
  getProfile(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>('/api/v1/profile');
  }
}
