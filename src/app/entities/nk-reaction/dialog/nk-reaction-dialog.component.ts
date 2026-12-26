import { HttpResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IPostDTO } from 'app/entities/models/nk-post.model';
import { IReaction, IReactionDTO } from 'app/entities/models/nk-reaction.model';
import { ChannelService } from 'app/entities/nk-channel/nk-channel.service';
import { AlertService } from 'app/shared/alert/alert.service';
import { ClickOutsideDirective } from 'app/shared/directives/click-outside.directive';
import SharedModule from 'app/shared/shared.module';
import { finalize, Observable } from 'rxjs';
import { ReactionService } from '../nk-reaction.service';

export interface ReactionSummary {
  counts: Record<string, number>;
  userEmoji: string | null;
  userReactionId: number | null;
}

@Component({
  standalone: true,
  selector: 'app-reaction-dialog',
  templateUrl: './nk-reaction-dialog.component.html',
  imports: [SharedModule, FormsModule, ReactiveFormsModule, ClickOutsideDirective],
})
export class ReactionDialogComponent {
  post = input<IPostDTO>();
  protected readonly postState = signal<IPostDTO | null>(null);

  // Services
  protected readonly activeChannel = inject(ChannelService).channel;
  protected readonly alertService = inject(AlertService);
  protected readonly reactionService = inject(ReactionService);

  // UI state
  isOpen = signal(false);
  isSaving = signal(false);

  emojis = ['👍', '❤️', '😂', '😮', '😡', '🤔'];

  // Sync immutable input → local writable state
  syncEffect = effect(() => {
    const p = this.post();
    if (p) this.postState.set(structuredClone(p));
  });

  // Derived state (single source of truth: the reactions list from the server)
  protected readonly summary = computed<ReactionSummary>(() =>
    this.summarize(this.postState()?.reactions ?? [])
  );

  protected readonly totalReactions = computed(() =>
    Object.values(this.summary().counts).reduce((a, b) => a + b, 0)
  );

  protected readonly emojiReactions = computed(() => Object.keys(this.summary().counts));

  protected readonly reactedByCurrentUser = computed(() => this.summary().userEmoji);

  protected readonly reactionId = computed(() => this.summary().userReactionId);

  toggle() {
    this.isOpen.update((v) => !v);
  }

  select(emoji: string) {
    this.isOpen.set(false);

    const post = this.postState();
    if (!post) return;

    const current = this.reactedByCurrentUser();
    const reactionId = this.reactionId();

    // Delete
    if (emoji === current) {
      if (reactionId == null) return;
      this.save(this.reactionService.delete(reactionId), () => this.applyDelete());
      return;
    }

    // Create or update
    const reaction = {
      id: reactionId ?? undefined,
      emoji,
      postId: post.id,
    };

    const req$ = reaction.id
      ? this.reactionService.update(reaction)
      : this.reactionService.create(reaction);

    this.save(req$, (r) => this.applyUpsert(r));
  }

  private save(
    result: Observable<HttpResponse<IReaction>>,
    onSuccess: (r: IReaction | null) => void
  ) {
    this.isSaving.set(true);

    result.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: ({ body }) => onSuccess(body),
      error: () =>
        this.alertService.addAlert({
          type: 'error',
          translationKey: 'ngelmakTranslation.entities.reaction.dialog.alerts.error',
          message: 'Une erreur est survenue lors de la sauvegarde.',
        }),
    });
  }

  /** Replaces the current user's reaction (if any) with the saved one. */
  private applyUpsert(saved: IReaction | null) {
    console.log(saved);

    const post = this.postState();
    const myChannelId = this.activeChannel()?.id;
    if (!post || !saved?.id || saved.emoji == null || myChannelId == null) return;

    const others = (post.reactions ?? []).filter((r) => r.channel?.id !== myChannelId);

    this.postState.set({
      ...post,
      reactions: [...others, { id: saved.id, emoji: saved.emoji, channel: this.activeChannel() }],
    });
  }

  /** Removes the current user's reaction from the list. */
  private applyDelete() {
    const post = this.postState();
    const myChannelId = this.activeChannel()?.id;
    if (!post || myChannelId == null) return;

    this.postState.set({
      ...post,
      reactions: (post.reactions ?? []).filter((r) => r.channel?.id !== myChannelId),
    });
  }

  private summarize(reactions: IReactionDTO[]): ReactionSummary {
    const counts: Record<string, number> = {};
    let userEmoji: string | null = null;
    let userReactionId: number | null = null;
    const myChannelId = this.activeChannel()?.id ?? null;

    for (const reaction of reactions) {
      // Count emoji occurrences
      counts[reaction.emoji] = (counts[reaction.emoji] ?? 0) + 1;

      // Detect current user's reaction
      if (myChannelId != null && reaction.channel?.id === myChannelId) {
        userEmoji = reaction.emoji;
        userReactionId = reaction.id;
      }
    }

    return { counts, userEmoji, userReactionId };
  }
}
