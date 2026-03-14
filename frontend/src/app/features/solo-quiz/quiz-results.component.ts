import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, QuizResultResponse } from '../../core/services/api.service';

@Component({
  selector: 'app-quiz-results',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (result()) {
      <div class="results-container">
        <div class="results-header">
          <h1>Quiz Complete!</h1>
          <div class="topic-info">{{ result()!.topicName }} - {{ result()!.difficulty }}</div>
        </div>

        <div class="score-card">
          <div class="big-score">{{ result()!.totalScore }}</div>
          <div class="score-label">Total Score</div>
          <div class="stats-row">
            <div class="stat">
              <div class="stat-value">{{ result()!.correctAnswers }}/{{ result()!.totalQuestions }}</div>
              <div class="stat-label">Correct</div>
            </div>
            <div class="stat">
              <div class="stat-value">{{ percentage() }}%</div>
              <div class="stat-label">Accuracy</div>
            </div>
            <div class="stat">
              <div class="stat-value">{{ result()!.maxStreak }}</div>
              <div class="stat-label">Best Streak</div>
            </div>
          </div>
        </div>

        <h3>Answer Review</h3>
        <div class="answers-list">
          @for (answer of result()!.answers; track answer.questionIndex) {
            <div class="answer-item" [class.correct]="answer.correct" [class.incorrect]="!answer.correct">
              <div class="answer-header">
                <span class="q-num">Q{{ answer.questionIndex + 1 }}</span>
                <span class="answer-status">{{ answer.correct ? 'Correct' : 'Incorrect' }}</span>
                @if (answer.points > 0) {
                  <span class="answer-points">+{{ answer.points }}</span>
                }
              </div>
              <div class="q-text">{{ answer.questionText }}</div>
              <div class="answer-details">
                @if (!answer.correct) {
                  <div class="your-answer">Your answer: {{ answer.selectedOption }}</div>
                }
                <div class="correct-answer">Correct: {{ answer.correctOption }}</div>
              </div>
              @if (answer.explanation) {
                <div class="answer-explanation">{{ answer.explanation }}</div>
              }
            </div>
          }
        </div>

        <button class="btn btn-primary" (click)="playAgain()">Play Again</button>
      </div>
    } @else {
      <div class="loading">Loading results...</div>
    }
  `,
  styles: [`
    .results-container { max-width: 700px; margin: 0 auto; }
    .results-header { text-align: center; margin-bottom: 2rem; }
    .results-header h1 {
      font-size: 2.5rem;
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .topic-info { color: #94a3b8; margin-top: 0.5rem; }
    .score-card {
      background: #1e293b;
      border-radius: 1rem;
      padding: 2rem;
      text-align: center;
      margin-bottom: 2rem;
    }
    .big-score {
      font-size: 4rem;
      font-weight: 800;
      background: linear-gradient(135deg, #fbbf24, #f59e0b);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .score-label { color: #94a3b8; margin-bottom: 1.5rem; }
    .stats-row {
      display: flex;
      justify-content: center;
      gap: 3rem;
    }
    .stat-value { font-size: 1.5rem; font-weight: 700; }
    .stat-label { color: #94a3b8; font-size: 0.85rem; }
    h3 { margin-bottom: 1rem; }
    .answers-list { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem; }
    .answer-item {
      background: #1e293b;
      border-radius: 0.75rem;
      padding: 1rem;
      border-left: 4px solid #334155;
      &.correct { border-left-color: #34d399; }
      &.incorrect { border-left-color: #f87171; }
    }
    .answer-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 0.5rem;
    }
    .q-num { font-weight: 700; color: #94a3b8; }
    .answer-status { font-weight: 600; }
    .answer-item.correct .answer-status { color: #34d399; }
    .answer-item.incorrect .answer-status { color: #f87171; }
    .answer-points { color: #fbbf24; font-weight: 600; margin-left: auto; }
    .q-text { color: #cbd5e1; margin-bottom: 0.5rem; }
    .answer-details { font-size: 0.9rem; color: #94a3b8; }
    .your-answer { color: #f87171; }
    .correct-answer { color: #34d399; }
    .answer-explanation {
      margin-top: 0.5rem;
      padding-top: 0.5rem;
      border-top: 1px solid #334155;
      color: #94a3b8;
      font-size: 0.9rem;
      line-height: 1.5;
    }
    .btn {
      padding: 0.75rem 1.5rem;
      border-radius: 0.5rem;
      border: none;
      cursor: pointer;
      font-size: 0.95rem;
      font-weight: 600;
    }
    .btn-primary {
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      color: #0f172a;
      width: 100%;
      padding: 1rem;
      font-size: 1.1rem;
      &:hover { opacity: 0.9; }
    }
    .loading { text-align: center; padding: 4rem; color: #94a3b8; }
  `],
})
export class QuizResultsComponent implements OnInit {
  result = signal<QuizResultResponse | null>(null);

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService,
  ) {}

  ngOnInit() {
    const sessionId = this.route.snapshot.paramMap.get('sessionId')!;
    this.apiService.getQuizResults(sessionId).subscribe((result) => {
      this.result.set(result);
    });
  }

  percentage(): number {
    const r = this.result();
    if (!r || r.totalQuestions === 0) return 0;
    return Math.round((r.correctAnswers / r.totalQuestions) * 100);
  }

  playAgain() {
    this.router.navigate(['/']);
  }
}
