import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ApiService, ProfileResponse } from '../../core/services/api.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (loading()) {
      <div class="loading">Loading profile...</div>
    } @else if (profile()) {
      <div class="profile-page">
        <div class="profile-header">
          <div class="avatar">{{ profile()!.nickname.charAt(0).toUpperCase() }}</div>
          <h1>{{ profile()!.nickname }}</h1>
          <div class="elo-badge">
            <span class="elo-value">{{ profile()!.eloRating }}</span>
            <span class="elo-label">ELO Rating</span>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.gamesPlayed }}</span>
            <span class="stat-label">Games Played</span>
          </div>
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.gamesWon }}</span>
            <span class="stat-label">Games Won</span>
          </div>
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.winRate | number:'1.0-0' }}%</span>
            <span class="stat-label">Win Rate</span>
          </div>
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.totalScore | number }}</span>
            <span class="stat-label">Total Score</span>
          </div>
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.currentStreak }}</span>
            <span class="stat-label">Current Streak</span>
          </div>
          <div class="stat-card">
            <span class="stat-number">{{ profile()!.bestStreak }}</span>
            <span class="stat-label">Best Streak</span>
          </div>
        </div>

        <div class="actions">
          <button class="action-btn" (click)="router.navigate(['/'])">Play a Quiz</button>
          <button class="action-btn secondary" (click)="router.navigate(['/leaderboard'])">View Leaderboard</button>
          <button class="logout-btn" (click)="logout()">End Session</button>
        </div>
      </div>
    } @else {
      <div class="empty">
        <p>No profile found. Start playing to create one!</p>
        <button class="action-btn" (click)="router.navigate(['/'])">Go Home</button>
      </div>
    }
  `,
  styles: [`
    .loading, .empty { text-align: center; padding: 4rem; color: #94a3b8; }

    .profile-page { max-width: 600px; margin: 0 auto; }

    .profile-header {
      text-align: center; margin-bottom: 2rem;
      .avatar {
        width: 80px; height: 80px; border-radius: 50%; margin: 0 auto 1rem;
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        display: flex; align-items: center; justify-content: center;
        font-size: 2rem; font-weight: 700;
      }
      h1 { margin: 0 0 1rem; font-size: 1.8rem; }
    }

    .elo-badge {
      display: inline-flex; flex-direction: column; align-items: center;
      background: #1e293b; padding: 0.75rem 2rem; border-radius: 1rem;
      border: 1px solid #334155;
      .elo-value { font-size: 2rem; font-weight: 700; color: #fbbf24; }
      .elo-label { font-size: 0.8rem; color: #64748b; text-transform: uppercase; }
    }

    .stats-grid {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 2rem;
      .stat-card {
        background: #1e293b; padding: 1.25rem; border-radius: 0.75rem; text-align: center;
        border: 1px solid #334155;
        .stat-number { display: block; font-size: 1.5rem; font-weight: 700; color: #38bdf8; }
        .stat-label { font-size: 0.8rem; color: #64748b; }
      }
    }

    .actions {
      display: flex; flex-direction: column; gap: 0.75rem; align-items: center;
    }

    .action-btn {
      width: 100%; max-width: 300px; padding: 0.75rem 1.5rem;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border: none; border-radius: 0.5rem; color: white; font-size: 1rem;
      font-weight: 600; cursor: pointer; transition: transform 0.2s;
      &:hover { transform: scale(1.02); }
      &.secondary { background: #334155; }
    }

    .logout-btn {
      margin-top: 1rem; padding: 0.5rem 1rem; background: none; border: 1px solid #475569;
      border-radius: 0.5rem; color: #94a3b8; cursor: pointer; font-size: 0.9rem;
      &:hover { border-color: #ef4444; color: #ef4444; }
    }
  `]
})
export class ProfileComponent implements OnInit {
  profile = signal<ProfileResponse | null>(null);
  loading = signal(true);

  constructor(
    private api: ApiService,
    private sessionService: SessionService,
    public router: Router,
  ) {}

  ngOnInit() {
    this.api.getProfile().subscribe({
      next: (p) => { this.profile.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  logout() {
    this.sessionService.deleteSession();
    this.router.navigate(['/']);
  }
}
