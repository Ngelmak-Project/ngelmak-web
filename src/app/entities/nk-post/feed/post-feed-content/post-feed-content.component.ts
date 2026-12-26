import { CommonModule } from '@angular/common';
import { Component, effect, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ITEMS_PER_PAGE } from 'app/config/pagination.constants';
import { IPostDTO } from 'app/entities/models/nk-post.model';
import { AlertService } from 'app/shared/alert/alert.service';
import { VisibleTriggerDirective } from 'app/shared/scrool-detection/visible-trigger.directive';
import SharedModule from 'app/shared/shared.module';
import { SkeletonComponent } from 'app/shared/skeleton/skeleton.component';
import { finalize, Subscription } from 'rxjs';
import { PostCardComponent } from '../../card/nk-post-card.component';
import { PostService } from '../../nk-post.service';
import { PostFeedStateService } from '../nk-post-feed-state.service';

@Component({
  selector: 'app-post-feed-content.component',
  imports: [
    CommonModule,
    SharedModule,
    PostCardComponent,
    VisibleTriggerDirective,
    SkeletonComponent,
  ],
  templateUrl: './post-feed-content.component.html',
})
export class PostFeedContentComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private postService = inject(PostService);
  private alertService = inject(AlertService);
  private state = inject(PostFeedStateService);

  private subs = new Subscription();

  // Feed data
  feeds = signal<IPostDTO[]>([]);
  hasNext = signal(true);
  isLoading = signal(false);

  // Pagination continuity
  sessionKey = signal<string | null>(null);

  // Internal pagination
  page = signal(null);
  readonly itemsPerPage = ITEMS_PER_PAGE;

  constructor() {
    // Parent created a new post → prepend it
    effect(() => {
      const newPost = this.state.newPost();
      if (newPost) {
        this.feeds.update((list) => [newPost, ...list]);
      }
    });
  }

  ngOnInit(): void {
    this.subs.add(this.route.queryParams.subscribe(() => this.loadAll(true)));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  // Infinite scroll handler
  handleScrollEnd(): void {
    if (this.isLoading()) return;
    if (!this.hasNext()) return;
    if (this.feeds().length === 0) return;
    this.loadNext();
  }

  loadNext(): void {
    this.page.update((p) => p + 1);
    this.loadAll();
  }

  private loadAll(reset = false): void {
    this.isLoading.set(true);
    const req = this.buildRequest();

    this.postService
      .feeds(req)
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.state.finishSearch();
        })
      )
      .subscribe({
        next: (res) => {
          const body = res.body!;
          const content = body.content ?? [];
          this.hasNext.set(content.length > 0);

          if (reset) {
            this.sessionKey.set(body.sessionKey);
            this.feeds.set(content);
          } else {
            this.feeds.update((list) => [...list, ...content]);
          }
        },
        error: () => {
          this.alertService.addAlert({
            type: 'warning',
            translationKey: 'ngelmakTranslation.entities.post.feed.alerts.error',
            message: 'Problème de chargement',
          });
        },
      });
  }

  private buildRequest(): any {
    const session = this.sessionKey();
    const params = this.route.snapshot.queryParamMap;
    if (!this.page()) {
      this.page.set(parseInt(params.get('page') ?? '1', 10))
    }
    return {
      sessionKey: session,
      // Query
      query: params.get('query') ?? undefined,
      // Filter
      own_channel: params.get('own_channel') === 'true',
      subscribed: params.get('subscribed') === 'true',
      notify: params.get('notify') === 'true',
      channel_ids: params.has('channel_ids') ? params.get('channel_ids') : undefined,
      from: params.has('from') ? params.get('from') : undefined,
      to: params.has('to') ? params.get('to') : undefined,
      // Pagination & Sorts
      page: this.page(),
      pageSize: parseInt(params.get('pageSize') ?? '20', 10),
      sorts: params.has('sorts') ? params.get('sorts') : undefined,
    };
  }

  handlePostDeleted(deletedPost: IPostDTO): void {
    this.feeds.update((list) => list.filter((p) => p.id != deletedPost.id));
  }
}
