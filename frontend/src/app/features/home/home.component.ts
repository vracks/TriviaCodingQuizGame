import { Component, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, TopicResponse, StartQuizRequest } from '../../core/services/api.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Session creation -->
    @if (!sessionService.isLoggedIn()) {
      <div class="welcome-section">
        <h1 class="title">Developer Trivia</h1>
        <p class="subtitle">Test your coding knowledge across 12+ topics</p>
        <div class="nickname-form">
          <input
            type="text"
            [(ngModel)]="nicknameInput"
            placeholder="Enter a nickname..."
            maxlength="30"
            class="nickname-input"
            (keyup.enter)="createSession()"
          />
          <button class="btn btn-primary" (click)="createSession()" [disabled]="nicknameInput.length < 2">
            Start Playing
          </button>
        </div>
      </div>
    }

    <!-- Topic selection -->
    @if (sessionService.isLoggedIn()) {
      <div class="player-bar">
        <span class="player-name">Playing as <strong>{{ sessionService.nickname() }}</strong></span>
        <button class="btn btn-small btn-outline" (click)="sessionService.deleteSession()">Leave</button>
      </div>

      <div class="mode-cards">
        <div class="mode-card" (click)="router.navigate(['/daily-challenge'])">
          <span class="mode-icon">&#128293;</span>
          <span class="mode-label">Daily Challenge</span>
          <span class="mode-desc">Build your streak</span>
        </div>
        <div class="mode-card battle" (click)="router.navigate(['/multiplayer'])">
          <span class="mode-icon">&#9876;</span>
          <span class="mode-label">1v1 Battle</span>
          <span class="mode-desc">Challenge a player</span>
        </div>
        <div class="mode-card" (click)="router.navigate(['/leaderboard'])">
          <span class="mode-icon">&#127942;</span>
          <span class="mode-label">Leaderboard</span>
          <span class="mode-desc">See top players</span>
        </div>
      </div>

      <h2 class="section-title">Choose a Topic</h2>
      <div class="topics-grid">
        @for (topic of topics(); track topic.id) {
          <div
            class="topic-card"
            [class.selected]="selectedTopic()?.id === topic.id"
            (click)="selectTopic(topic)"
          >
            <div class="topic-icon">{{ getTopicEmoji(topic.slug) }}</div>
            <div class="topic-name">{{ topic.displayName }}</div>
            <div class="topic-counts">
              <span class="count easy">{{ topic.easyCount }} Easy</span>
              <span class="count medium">{{ topic.mediumCount }} Med</span>
              <span class="count hard">{{ topic.hardCount }} Hard</span>
            </div>
          </div>
        }
      </div>

      @if (selectedTopic()) {
        <div class="quiz-config">
          <h3>Configure Quiz</h3>
          <div class="config-row">
            <label>Difficulty</label>
            <div class="difficulty-buttons">
              @for (d of difficulties; track d) {
                <button
                  class="btn btn-diff"
                  [class.active]="selectedDifficulty() === d"
                  (click)="selectedDifficulty.set(d)"
                >{{ d }}</button>
              }
            </div>
          </div>
          <div class="config-row">
            <label>Questions</label>
            <div class="question-count-buttons">
              @for (c of questionCounts; track c) {
                <button
                  class="btn btn-diff"
                  [class.active]="selectedCount() === c"
                  (click)="selectedCount.set(c)"
                >{{ c }}</button>
              }
            </div>
          </div>
          <button class="btn btn-primary btn-large" (click)="startQuiz()" [disabled]="loading()">
            {{ loading() ? 'Starting...' : 'Start Quiz' }}
          </button>
        </div>
      }
    }
  `,
  styles: [`
    .welcome-section {
      text-align: center;
      padding: 4rem 0;
    }
    .title {
      font-size: 3rem;
      font-weight: 800;
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin-bottom: 0.5rem;
    }
    .subtitle {
      color: #94a3b8;
      font-size: 1.2rem;
      margin-bottom: 2rem;
    }
    .nickname-form {
      display: flex;
      gap: 1rem;
      justify-content: center;
      max-width: 500px;
      margin: 0 auto;
    }
    .nickname-input {
      flex: 1;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      border: 1px solid #334155;
      background: #1e293b;
      color: #e2e8f0;
      font-size: 1rem;
      outline: none;
      &:focus { border-color: #38bdf8; }
    }
    .btn {
      padding: 0.75rem 1.5rem;
      border-radius: 0.5rem;
      border: none;
      cursor: pointer;
      font-size: 0.95rem;
      font-weight: 600;
      transition: all 0.2s;
    }
    .btn-primary {
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      color: #0f172a;
      &:hover { opacity: 0.9; transform: translateY(-1px); }
      &:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    }
    .btn-outline {
      background: transparent;
      color: #94a3b8;
      border: 1px solid #334155;
      &:hover { border-color: #94a3b8; }
    }
    .btn-small { padding: 0.4rem 0.8rem; font-size: 0.8rem; }
    .btn-large { padding: 1rem 2rem; font-size: 1.1rem; margin-top: 1rem; }
    .btn-diff {
      padding: 0.5rem 1rem;
      background: #1e293b;
      color: #94a3b8;
      border: 1px solid #334155;
      &.active { background: #38bdf8; color: #0f172a; border-color: #38bdf8; }
      &:hover:not(.active) { border-color: #94a3b8; }
    }
    .player-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
      padding: 1rem;
      background: #1e293b;
      border-radius: 0.5rem;
    }
    .player-name { color: #94a3b8; }
    .section-title { font-size: 1.5rem; margin-bottom: 1.5rem; }
    .topics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .topic-card {
      padding: 1.25rem;
      background: #1e293b;
      border-radius: 0.75rem;
      border: 2px solid transparent;
      cursor: pointer;
      text-align: center;
      transition: all 0.2s;
      &:hover { border-color: #334155; transform: translateY(-2px); }
      &.selected { border-color: #38bdf8; background: #1e293b; }
    }
    .topic-icon { font-size: 2rem; margin-bottom: 0.5rem; }
    .topic-name { font-weight: 600; margin-bottom: 0.5rem; }
    .topic-counts {
      display: flex;
      gap: 0.5rem;
      justify-content: center;
      font-size: 0.7rem;
    }
    .count {
      padding: 0.15rem 0.4rem;
      border-radius: 0.25rem;
      &.easy { background: #065f4620; color: #34d399; }
      &.medium { background: #92400e20; color: #fbbf24; }
      &.hard { background: #991b1b20; color: #f87171; }
    }
    .quiz-config {
      background: #1e293b;
      padding: 1.5rem;
      border-radius: 0.75rem;
      max-width: 500px;
      h3 { margin-bottom: 1rem; }
    }
    .config-row {
      margin-bottom: 1rem;
      label { display: block; color: #94a3b8; margin-bottom: 0.5rem; font-size: 0.9rem; }
    }
    .difficulty-buttons, .question-count-buttons {
      display: flex;
      gap: 0.5rem;
    }
    .mode-cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .mode-card {
      background: #1e293b;
      padding: 1.25rem;
      border-radius: 0.75rem;
      text-align: center;
      cursor: pointer;
      border: 2px solid transparent;
      transition: all 0.2s;
      &:hover { border-color: #38bdf8; transform: translateY(-2px); }
      &.battle:hover { border-color: #ef4444; }
    }
    .mode-icon { display: block; font-size: 2rem; margin-bottom: 0.5rem; }
    .mode-label { display: block; font-weight: 600; font-size: 1rem; }
    .mode-desc { display: block; font-size: 0.8rem; color: #64748b; margin-top: 0.25rem; }
  `],
})
export class HomeComponent {
  nicknameInput = '';
  topics = signal<TopicResponse[]>([]);
  selectedTopic = signal<TopicResponse | null>(null);
  selectedDifficulty = signal<'EASY' | 'MEDIUM' | 'HARD'>('EASY');
  selectedCount = signal(10);
  loading = signal(false);

  difficulties: ('EASY' | 'MEDIUM' | 'HARD')[] = ['EASY', 'MEDIUM', 'HARD'];
  questionCounts = [5, 10, 15, 20];

  constructor(
    private apiService: ApiService,
    public sessionService: SessionService,
    public router: Router,
  ) {
    effect(() => {
      if (this.sessionService.isLoggedIn()) {
        this.loadTopics();
      }
    });
  }

  createSession() {
    if (this.nicknameInput.length < 2) return;
    this.sessionService.createSession(this.nicknameInput).subscribe(() => {
      this.loadTopics();
    });
  }

  loadTopics() {
    this.apiService.getCategories().subscribe((topics) => {
      this.topics.set(topics);
    });
  }

  selectTopic(topic: TopicResponse) {
    this.selectedTopic.set(topic);
  }

  startQuiz() {
    const topic = this.selectedTopic();
    if (!topic) return;

    this.loading.set(true);
    const request: StartQuizRequest = {
      topicId: topic.id,
      difficulty: this.selectedDifficulty(),
      questionCount: this.selectedCount(),
    };

    this.apiService.startQuiz(request).subscribe({
      next: (res) => {
        this.router.navigate(['/quiz', res.sessionId]);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  getTopicEmoji(slug: string): string {
    const map: Record<string, string> = {
      java: '\u2615', spring: '\ud83c\udf31', angular: '\ud83c\udd70\ufe0f',
      typescript: '\ud83d\udcd8', javascript: '\ud83d\udfe1', sql: '\ud83d\uddc3\ufe0f',
      git: '\ud83d\udd00', docker: '\ud83d\udc33', linux: '\ud83d\udc27',
      python: '\ud83d\udc0d', react: '\u269b\ufe0f', algorithms: '\ud83e\udde0',
    };
    return map[slug] ?? '\ud83d\udcbb';
  }
}
