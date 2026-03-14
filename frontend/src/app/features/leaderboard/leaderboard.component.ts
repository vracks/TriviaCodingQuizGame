import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService, LeaderboardEntry, TopicResponse } from '../../core/services/api.service';

type TabType = 'GLOBAL' | 'WEEKLY' | 'TOPIC';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="leaderboard-page">
      <h1>Leaderboard</h1>

      <div class="tabs">
        <button class="tab" [class.active]="activeTab() === 'GLOBAL'" (click)="switchTab('GLOBAL')">Global</button>
        <button class="tab" [class.active]="activeTab() === 'WEEKLY'" (click)="switchTab('WEEKLY')">Weekly</button>
        <button class="tab" [class.active]="activeTab() === 'TOPIC'" (click)="switchTab('TOPIC')">By Topic</button>
      </div>

      @if (activeTab() === 'TOPIC') {
        <div class="topic-selector">
          @for (topic of topics(); track topic.id) {
            <button class="topic-chip"
                    [class.active]="selectedTopicSlug() === topic.slug"
                    (click)="selectTopic(topic.slug)">
              {{ topic.displayName }}
            </button>
          }
        </div>
      }

      <div class="my-rank" *ngIf="myGlobalRank() > 0">
        <span class="rank-label">Your Rank:</span>
        <span class="rank-value">#{{ activeTab() === 'WEEKLY' ? myWeeklyRank() : myGlobalRank() }}</span>
      </div>

      @if (loading()) {
        <div class="loading">Loading...</div>
      } @else if (entries().length === 0) {
        <div class="empty">No entries yet. Play some games to get on the board!</div>
      } @else {
        <div class="entries-table">
          <div class="table-header">
            <span class="col-rank">Rank</span>
            <span class="col-player">Player</span>
            <span class="col-score">Score</span>
            <span class="col-games">Games</span>
          </div>
          @for (entry of entries(); track entry.rank) {
            <div class="table-row" [class.top-3]="entry.rank <= 3" [class.rank-1]="entry.rank === 1">
              <span class="col-rank">
                @if (entry.rank === 1) { <span class="medal">&#x1F947;</span> }
                @else if (entry.rank === 2) { <span class="medal">&#x1F948;</span> }
                @else if (entry.rank === 3) { <span class="medal">&#x1F949;</span> }
                @else { #{{ entry.rank }} }
              </span>
              <span class="col-player">
                <span class="player-name">{{ entry.nickname }}</span>
                <span class="player-elo">{{ entry.eloRating }} ELO</span>
              </span>
              <span class="col-score">{{ entry.score | number }}</span>
              <span class="col-games">{{ entry.gamesPlayed }}</span>
            </div>
          }
        </div>

        <div class="pagination" *ngIf="totalPages() > 1">
          <button [disabled]="currentPage() === 0" (click)="loadPage(currentPage() - 1)">Previous</button>
          <span>Page {{ currentPage() + 1 }} of {{ totalPages() }}</span>
          <button [disabled]="currentPage() + 1 >= totalPages()" (click)="loadPage(currentPage() + 1)">Next</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .leaderboard-page { max-width: 700px; margin: 0 auto; }

    h1 { text-align: center; font-size: 2rem; margin-bottom: 1.5rem; }

    .tabs {
      display: flex; gap: 0.5rem; justify-content: center; margin-bottom: 1.5rem;
      .tab {
        padding: 0.6rem 1.5rem; background: #1e293b; border: 2px solid #334155;
        border-radius: 0.5rem; color: #94a3b8; cursor: pointer; font-size: 0.95rem;
        &.active { border-color: #38bdf8; color: #38bdf8; background: #0c1929; }
        &:hover:not(.active) { border-color: #475569; }
      }
    }

    .topic-selector {
      display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; margin-bottom: 1.5rem;
      .topic-chip {
        padding: 0.4rem 1rem; background: #1e293b; border: 1px solid #334155;
        border-radius: 2rem; color: #94a3b8; cursor: pointer; font-size: 0.85rem;
        &.active { background: #1e3a5f; border-color: #38bdf8; color: #38bdf8; }
      }
    }

    .my-rank {
      text-align: center; margin-bottom: 1.5rem; padding: 1rem; background: #1e293b;
      border-radius: 0.75rem; border: 1px solid #334155;
      .rank-label { color: #94a3b8; margin-right: 0.5rem; }
      .rank-value { font-size: 1.5rem; font-weight: 700; color: #fbbf24; }
    }

    .loading, .empty { text-align: center; padding: 3rem; color: #94a3b8; }

    .entries-table { background: #1e293b; border-radius: 1rem; overflow: hidden; }

    .table-header {
      display: grid; grid-template-columns: 80px 1fr 100px 80px;
      padding: 0.75rem 1.5rem; background: #0f172a; font-size: 0.8rem;
      color: #64748b; text-transform: uppercase; letter-spacing: 0.05em;
    }

    .table-row {
      display: grid; grid-template-columns: 80px 1fr 100px 80px;
      padding: 0.75rem 1.5rem; border-bottom: 1px solid #0f172a;
      align-items: center; transition: background 0.2s;
      &:hover { background: #263041; }
      &.rank-1 { background: rgba(251, 191, 36, 0.05); }
    }

    .medal { font-size: 1.3rem; }

    .col-rank { font-weight: 600; color: #94a3b8; }
    .col-player {
      display: flex; flex-direction: column;
      .player-name { font-weight: 600; }
      .player-elo { font-size: 0.8rem; color: #64748b; }
    }
    .col-score { font-weight: 700; color: #fbbf24; text-align: right; }
    .col-games { color: #94a3b8; text-align: right; }

    .pagination {
      display: flex; justify-content: center; align-items: center; gap: 1rem;
      margin-top: 1.5rem;
      button {
        padding: 0.5rem 1rem; background: #334155; border: none; border-radius: 0.5rem;
        color: #e2e8f0; cursor: pointer;
        &:disabled { opacity: 0.4; cursor: not-allowed; }
      }
      span { color: #94a3b8; }
    }
  `]
})
export class LeaderboardComponent implements OnInit {
  activeTab = signal<TabType>('GLOBAL');
  entries = signal<LeaderboardEntry[]>([]);
  topics = signal<TopicResponse[]>([]);
  selectedTopicSlug = signal('java');
  currentPage = signal(0);
  totalPages = signal(0);
  loading = signal(false);
  myGlobalRank = signal(0);
  myWeeklyRank = signal(0);

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.loadLeaderboard();
    this.api.getCategories().subscribe(t => this.topics.set(t));
    this.api.getMyRank().subscribe({
      next: (r) => {
        this.myGlobalRank.set(r.globalRank);
        this.myWeeklyRank.set(r.weeklyRank);
      },
      error: () => {},
    });
  }

  switchTab(tab: TabType) {
    this.activeTab.set(tab);
    this.currentPage.set(0);
    this.loadLeaderboard();
  }

  selectTopic(slug: string) {
    this.selectedTopicSlug.set(slug);
    this.currentPage.set(0);
    this.loadLeaderboard();
  }

  loadPage(page: number) {
    this.currentPage.set(page);
    this.loadLeaderboard();
  }

  private loadLeaderboard() {
    this.loading.set(true);
    const topicSlug = this.activeTab() === 'TOPIC' ? this.selectedTopicSlug() : undefined;
    this.api.getLeaderboard(this.activeTab(), this.currentPage(), 20, topicSlug).subscribe({
      next: (res) => {
        this.entries.set(res.entries);
        this.totalPages.set(res.totalPages);
        this.loading.set(false);
      },
      error: () => {
        this.entries.set([]);
        this.loading.set(false);
      },
    });
  }
}
