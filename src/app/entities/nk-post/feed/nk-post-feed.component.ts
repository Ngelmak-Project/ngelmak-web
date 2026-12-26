import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PostUpdateComponent } from 'app/entities/nk-post/update/nk-post-update.component';
import SharedModule from 'app/shared/shared.module';
import { PostFeedStateService } from './nk-post-feed-state.service';
import {
  CalendarPickerComponent,
  DateRange,
} from 'app/shared/calendar-picker/calendar-picker.component';
import { ClickOutsideDirective } from 'app/shared/directives/click-outside.directive';
import { ChannelService } from 'app/entities/nk-channel/nk-channel.service';

// Define the interface matching your Go struct
interface FilterQuery {
  session_key?: string;
  own_channel?: boolean;
  subscribed?: boolean;
  notify?: boolean;
  channel_ids?: string; // CSV string for URL
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  query?: string;
  lang?: string;
  sorts?: string; // CSV string for URL
}

// Internal state interface
interface FilterState {
  filtersOpen: boolean;
  sessionKey: string;
  ownChannel: boolean;
  subscribed: boolean;
  notify: boolean;
  channelIds: number[];
  focusedField: 'from' | 'to' | null;
  from: Date;
  to: Date;
  sorts: string[];
}

@Component({
  standalone: true,
  selector: 'app-post-feed',
  templateUrl: './nk-post-feed.component.html',
  imports: [
    RouterModule,
    FormsModule,
    SharedModule,
    PostUpdateComponent,
    CalendarPickerComponent,
    ClickOutsideDirective,
  ],
})
export class PostFeedComponent implements OnInit {
  activeChannel = inject(ChannelService).channel;
  private state = inject(PostFeedStateService);

  isLoading = signal(false);
  isSearching = this.state.isSearching;

  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly filters = signal<FilterState>({
    filtersOpen: false,
    sessionKey: '',
    ownChannel: false,
    subscribed: false,
    notify: false,
    channelIds: [],
    focusedField: null,
    from: null,
    to: null,
    sorts: [],
  });

  readonly filterQuery = computed<FilterQuery>(() => {
    const state = this.filters();
    const query: FilterQuery = {};

    if (state.sessionKey) query.session_key = state.sessionKey;
    if (state.ownChannel) query.own_channel = true;
    if (state.subscribed) query.subscribed = true;
    if (state.notify) query.notify = true;
    if (state.channelIds.length > 0) query.channel_ids = state.channelIds.join(',');

    if (state.from) {
      query.from = state.from.toISOString().split('T')[0];
    }
    if (state.to) {
      query.to = state.to.toISOString().split('T')[0];
    }

    if (state.sorts.length > 0) query.sorts = state.sorts.join(',');

    return query;
  });

  ngOnInit(): void {
    this.initFiltersFromUrl();
  }

  applyFilters() {
    if (this.isSearching()) return;

    const query = this.filterQuery();
    this.router.navigate([], { queryParams: query, relativeTo: this.route });
  }

  applyWeekFilter() {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + 1);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    this.filters.update((s) => ({
      ...s,
      from: startOfWeek,
      to: endOfWeek,
      filtersOpen: false,
    }));
    this.router.navigate([], {
      queryParams: { view: 'week', ...this.filterQuery() },
      relativeTo: this.route,
    });
  }

  applyMonthFilter() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    this.filters.update((s) => ({
      ...s,
      from: startOfMonth,
      to: endOfMonth,
      filtersOpen: false,
    }));
    this.router.navigate([], {
      queryParams: { view: 'month', ...this.filterQuery() },
      relativeTo: this.route,
    });
  }

  view = signal('');

  private initFiltersFromUrl() {
    this.route.queryParams.subscribe((params) => {
      this.view.set(params['view'] || '');
      const currentRoute = this.router.url;

      let state: Partial<FilterState> = {
        filtersOpen: false,
        sessionKey: params['session_key'] || '',
        ownChannel: params['own_channel'] === 'true',
        subscribed: params['subscribed'] === 'true',
        notify: params['notify'] === 'true',
        channelIds: params['channel_ids'] ? params['channel_ids'].split(',').map(Number) : [],
        from: params['from'] ? new Date(params['from']) : null,
        to: params['to'] ? new Date(params['to']) : null,
        sorts: params['sorts'] ? params['sorts'].split(',') : [],
      };

      if (currentRoute.includes('/week')) {
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + 1);
        state.from = startOfWeek;
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        state.to = endOfWeek;
      } else if (currentRoute.includes('/month')) {
        const now = new Date();
        state.from = new Date(now.getFullYear(), now.getMonth(), 1);
        state.to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      }

      this.filters.update((s) => ({ ...s, ...state }));
    });
  }

  toggleFilter(forceclose?: boolean) {
    if (forceclose) {
      this.filters.update((s) => ({ ...s, filtersOpen: false }));
      return;
    }
    this.filters.update((s) => ({ ...s, filtersOpen: !s.filtersOpen }));
  }

  toggleCheckbox(field: 'ownChannel' | 'subscribed' | 'notify') {
    this.filters.update((s) => ({ ...s, [field]: !s[field] }));
  }

  toggleSort(sort: string, checked: boolean) {
    this.filters.update((s) => ({
      ...s,
      sorts: checked ? [...s.sorts, sort] : s.sorts.filter((item) => item !== sort),
    }));
  }

  toggleDateRange(field: 'from' | 'to' | null): void {
    this.filters.update((s) => ({ ...s, focusedField: s.focusedField !== field ? field : null }));
  }

  updateDate(field: 'from' | 'to', value: Date | DateRange): void {
    this.filters.update((s) => ({ ...s, [field]: value, focusedField: null }));
  }

  /**
   * Add newly created post to the top of the feed.
   */
  handlePostSaved(post: any) {
    this.state.pushNewPost(post);
  }
}
