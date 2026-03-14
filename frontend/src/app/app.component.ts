import { Component } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { SessionService } from './core/services/session.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <div class="app-container">
      <header class="app-header">
        <a routerLink="/" class="logo">
          <span class="logo-icon">&#60;/&#62;</span>
          <span class="logo-text">DevTrivia</span>
        </a>
        @if (sessionService.isLoggedIn()) {
          <nav class="nav-links">
            <a routerLink="/daily-challenge" class="nav-link">Daily</a>
            <a routerLink="/multiplayer" class="nav-link">1v1 Battle</a>
            <a routerLink="/leaderboard" class="nav-link">Leaderboard</a>
            <a routerLink="/profile" class="nav-link">{{ sessionService.nickname() }}</a>
          </nav>
        }
      </header>
      <main class="app-main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .app-container {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: #0f172a;
      color: #e2e8f0;
    }
    .app-header {
      padding: 1rem 2rem;
      border-bottom: 1px solid #1e293b;
      background: #0f172a;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      text-decoration: none;
      color: #e2e8f0;
      font-size: 1.5rem;
      font-weight: 700;
    }
    .logo-icon {
      color: #38bdf8;
      font-family: monospace;
    }
    .nav-links {
      display: flex;
      gap: 1.5rem;
    }
    .nav-link {
      color: #94a3b8;
      text-decoration: none;
      font-size: 0.95rem;
      font-weight: 500;
      transition: color 0.2s;
      &:hover { color: #38bdf8; }
    }
    .app-main {
      flex: 1;
      padding: 2rem;
      max-width: 1200px;
      margin: 0 auto;
      width: 100%;
    }
  `],
})
export class AppComponent {
  constructor(public sessionService: SessionService) {}
}
