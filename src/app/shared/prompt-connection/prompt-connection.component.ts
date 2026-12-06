import { afterNextRender, Component, inject, input } from '@angular/core';
import { AuthenticationService } from 'app/core/auth/auth.service';
import { StateStorageService } from 'app/core/storage/state-storage.service';
import SharedModule from '../shared.module';
import { AlertService } from './../alert/alert.service';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const storageKey = 'connection-prompt-last-shown';

@Component({
  standalone: true,
  selector: 'app-prompt-connection',
  imports: [SharedModule],
  templateUrl: './prompt-connection.component.html',
})
export class PromptConnectionComponent {
  readonly showEveryMs = input<number>(ONE_DAY_MS);

  activeUser = inject(AuthenticationService).authentication;
  private storageService = inject(StateStorageService);
  private alertService = inject(AlertService);

  // Localstorage key used to remember the last time the prompt was shown.

  constructor() {
    afterNextRender(() => this.evaluateVisibility());
  }

  private async evaluateVisibility(): Promise<void> {
    const now = Date.now();

    let lastShown = 0;
    try {
      lastShown = Number(await this.storageService.getItem(storageKey)) || 0;
    } catch {
      // Storage can be unavailable (private mode, blocked cookies).
    }

    const due = now - lastShown >= this.showEveryMs();

    if (due && this.activeUser()) {
      try {
        await this.storageService.setItem(storageKey, String(now));
      } catch {}
      this.alertService.addAlert({
        type: 'info',
        translationKey: 'ngelmakTranslation.entities.post.update.unauthenticated.description',
        timeout: 10_000,
      });
    }
  }
}
