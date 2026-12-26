import { Component, computed, effect, inject, Injectable, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SignInService } from 'app/authentication/sign-in/sign-in.service';
import { LANGUAGES } from 'app/config/language.constants';
import { AuthenticationService } from 'app/core/auth/auth.service';
import { StateStorageService } from 'app/core/storage/state-storage.service';
import { ChannelService } from 'app/entities/nk-channel/nk-channel.service';
import { PostFeedStateService } from 'app/entities/nk-post/feed/nk-post-feed-state.service';
import { fadeInOutDown400ms } from 'app/shared/animations/fade-in-out.animation';
import { fadeInUp400ms } from 'app/shared/animations/fade-in-up.animation';
import { ClickOutsideDirective } from 'app/shared/directives/click-outside.directive';
import { UserInitialsPipe } from 'app/shared/pipes/user-initials.pipe';
import SharedModule from 'app/shared/shared.module';
import { TranslationService } from 'app/shared/translation/translation.service';
import { environment } from 'environments/environment.development';

@Injectable({ providedIn: 'root' })
export class NavbarService {
  state = signal<boolean>(false);
}

@Component({
  standalone: true,
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  imports: [RouterModule, SharedModule, ClickOutsideDirective, UserInitialsPipe],
  animations: [fadeInUp400ms, fadeInOutDown400ms],
})
export default class NavbarComponent {
  private sidebarBehavior = inject(NavbarService);
  private signInService = inject(SignInService);
  private translateService = inject(TranslationService);
  private authService = inject(AuthenticationService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private storageService = inject(StateStorageService);
  private state = inject(PostFeedStateService);

  user = inject(AuthenticationService).authentication;
  activeChannel = inject(ChannelService).channel;
  inProduction?: boolean = environment.production;
  isNavbarCollapsed = signal(true);
  lang = this.translateService.lang;
  languages = LANGUAGES;

  isDarkMode = signal(true); // Manage the dark mode state
  menu = signal({
    SearchPannel: false,
    UserSettings: false,
    Notifications: false,
    LanguageSettings: false,
  });
  isSidebarOpened = computed(() => this.sidebarBehavior.state());

  constructor() {
    effect(() => {
      const userPreference = this.user()?.darkModeEnabled;
      const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

      // User preference takes priority; fall back to system theme
      const shouldBeDark = userPreference ?? systemPrefersDark;

      if (shouldBeDark) {
        this.isDarkMode.set(true);
        document.documentElement.classList.add('dark');
      } else {
        this.isDarkMode.set(false);
        document.documentElement.classList.remove('dark');
      }
    });
    // Read query param on reload
    this.route.queryParams.subscribe((params) => {
      const q = params['q'];
      if (q) {
        this.query.set(q);
        this.state.startSearch();
        this.menu.update((m) => ({ ...m, SearchPannel: false }));
      }
    });
    this.initializeTheme();
  }

  toggle(
    key: 'SearchPannel' | 'UserSettings' | 'Notifications' | 'LanguageSettings',
    value?: boolean
  ): void {
    this.menu.update((m) => ({ ...m, [key]: value || !m[key] }));
  }

  async initializeTheme() {
    // 1. Try stored preference
    const stored = await this.storageService.getTheme();

    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      this.applyTheme(stored);
      this.isDarkMode.set(stored === 'dark' || (stored === 'system' && this.systemPrefersDark()));
      return;
    }

    // 2. Check DOM (SSR or hydration)
    if (document.documentElement.classList.contains('dark')) {
      this.isDarkMode.set(true);
      return;
    }

    // 3. System preference fallback
    const prefersDark = this.systemPrefersDark();
    this.isDarkMode.set(prefersDark);
    this.applyTheme(prefersDark ? 'dark' : 'light');
  }

  private systemPrefersDark(): boolean {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private applyTheme(theme: 'light' | 'dark' | 'system') {
    if (theme === 'system') {
      const prefersDark = this.systemPrefersDark();
      document.documentElement.classList.toggle('dark', prefersDark);
      return;
    }

    document.documentElement.classList.toggle('dark', theme === 'dark');
  }

  toggleDarkMode() {
    const newValue = !this.isDarkMode();
    this.isDarkMode.set(newValue);

    const theme = newValue ? 'dark' : 'light';

    // Apply immediately theme
    this.applyTheme(theme);

    // Store preference : fire-and-forget store
    this.storageService.storeTheme(theme);

    // Sync to backend
    this.authService.updateUser({ darkModeEnabled: newValue });
  }

  toggleSidebar() {
    this.sidebarBehavior.state.set(!this.isSidebarOpened());
  }

  changeLanguage(lang: string): void {
    this.translateService
      .setLanguage(lang)
      .catch((error) => console.error('Failed to set language:', error));
    this.toggle('LanguageSettings', false);
  }

  collapseNavbar(): void {
    this.isNavbarCollapsed.set(true);
  }

  logout(): void {
    this.toggle('UserSettings', false);
    this.collapseNavbar();
    this.signInService.signOut();
    this.router.navigate(['']);
  }

  toggleNavbar(): void {
    this.isNavbarCollapsed.update((isNavbarCollapsed) => !isNavbarCollapsed);
  }

  // Search query (visible in URL)
  query = signal('');
  /**
   * Computed boolean: search is allowed only if query length >= 3
   */
  validForSearch = computed(() => this.query().length >= 3);
  isSearching = this.state.isSearching;

  /**
   * Triggered when user clicks search button.
   * Only updates the URL with the query (NOT page/size).
   */
  search(): void {
    if (!this.validForSearch()) return;

    this.state.startSearch(); // parent sets searching=true

    this.router.navigate(['/search'], {
      queryParams: { query: this.query() },
    });

    this.toggle('SearchPannel', false);
  }

  clearSearch() {
    this.toggle('SearchPannel', false);
    this.router.navigate(['/']);
  }
}
