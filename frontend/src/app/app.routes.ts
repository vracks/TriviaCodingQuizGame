import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent),
  },
  {
    path: 'quiz/:sessionId',
    loadComponent: () => import('./features/solo-quiz/solo-quiz.component').then(m => m.SoloQuizComponent),
  },
  {
    path: 'results/:sessionId',
    loadComponent: () => import('./features/solo-quiz/quiz-results.component').then(m => m.QuizResultsComponent),
  },
  {
    path: 'daily-challenge',
    loadComponent: () => import('./features/daily-challenge/daily-challenge.component').then(m => m.DailyChallengeComponent),
  },
  {
    path: 'multiplayer',
    loadComponent: () => import('./features/multiplayer/multiplayer-lobby.component').then(m => m.MultiplayerLobbyComponent),
  },
  {
    path: 'multiplayer/game/:roomId',
    loadComponent: () => import('./features/multiplayer/game-room.component').then(m => m.GameRoomComponent),
  },
  {
    path: 'leaderboard',
    loadComponent: () => import('./features/leaderboard/leaderboard.component').then(m => m.LeaderboardComponent),
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
