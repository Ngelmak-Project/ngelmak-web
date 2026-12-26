import { HttpClient, HttpResponse } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { Authentication } from 'app/core/auth/auth.model';
import { AuthenticationService } from 'app/core/auth/auth.service';
import { ApiConfigService } from 'app/core/config/api-config.service';
import { createRequestOption } from 'app/core/request/request-util';
import { StateStorageService } from 'app/core/storage/state-storage.service';
import {
  IChannel,
  IEngagementStats,
  ISubscriptionDetailDTO,
  ISubscriptionDTO,
} from 'app/entities/models/nk-channel.model';
import { Observable } from 'rxjs';

export type EntityResponseType = HttpResponse<IChannel>;
export type EntityArrayResponseType = HttpResponse<IChannel[]>;

@Injectable({ providedIn: 'root' })
export class ChannelService {
  /**
   * Holds the current user's channel.
   * Null means "no authenticated user" or "channel not loaded".
   */
  private readonly _channel = signal<IChannel | null>(null);

  /**
   * Public readonly signal for components.
   */
  readonly channel = this._channel.asReadonly();
  private authService = inject(AuthenticationService);
  private _prevAuth = signal<Authentication | null>(null);

  private http = inject(HttpClient);
  private resourceUrl = inject(ApiConfigService).buildApiUrl('news/v1', 'channels');
  private stateStorageService = inject(StateStorageService);

  constructor() {
    effect(() => {
      const auth = this.authService.authentication();
      const prev = this._prevAuth();

      // Authentication became valid → initialize channel
      if (!prev && auth) {
        this.loadChannel().catch((err) => console.error('Channel load failed:', err));
      }

      // Authentication became invalid → clear channel
      if (prev && !auth) {
        this._channel.set(null);
      }

      // Track current state for next evaluation
      this._prevAuth.set(auth);
    });
  }

  /**
   * Fetches the current user's channel from the backend.
   * Called automatically when authentication changes.
   */
  private async loadChannel(): Promise<void> {
    const cachedChannel = await this.stateStorageService.getChannel();

    if (cachedChannel) {
      this._channel.set(cachedChannel);
      return;
    }

    this.http.get<IChannel>(`${this.resourceUrl}/me`).subscribe({
      next: (acc) => this.updateLocalChannel(acc),
      error: () => this.updateLocalChannel(null),
    });
  }

  /**
   * Allows manual updates to the channel (e.g., after editing profile).
   */
  async updateLocalChannel(channel: IChannel | null): Promise<void> {
    this._channel.set(channel);
    if (channel) {
      await this.stateStorageService.storeChannel(channel);
    } else {
      await this.stateStorageService.clearChannel();
      this.createDefaultChannel(); // Create a default channel if none exists.
    }
  }

  /**
   * Creates a default channel for the user if none exists.
   * The default channel name is generated based on the app name, current month/day,
   * and a random mixed-case alphanumeric suffix.
   */
  private createDefaultChannel() {
    const defaultChannel: IChannel = {
      name: this.generateChannelName('Ngelmak', 3),
      description: '',
      visibility: 'PUBLIC',
    };

    // Update the local channel signal after creation
    this.create(defaultChannel).subscribe(({ body }) => this.updateLocalChannel(body));
  }

  /**
   * Generates a channel name using the app name, current month/day,
   * and a random mixed-case alphanumeric suffix of the given length.
   *
   * @param {string} appName - The application name prefix
   * @param {number} suffixLength - The number of random alphanumeric characters to append
   * @return {string} The generated channel name
   */
  private generateChannelName(appName, suffixLength) {
    const now = new Date();

    // Format month/day (e.g., "Jan01" for January 1st)
    const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' });
    const monthDay = monthFormatter.format(now).replace(' ', '');

    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let suffix = '';

    for (let i = 0; i < suffixLength; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return `${appName}-${monthDay}-${suffix}`;
  }

  /**
   * Add a subscription to the local list of followed channels.
   * @param subscription The subscription to add.
   */
  addLocalSubs(subscription: ISubscriptionDetailDTO): void {
    this._channel.update((value) => ({
      ...value,
      stats: { ...value.stats, following: [...value.stats.following, subscription] },
    }));
  }

  /**
   * Remove a subscription from the local list of followed channels.
   * @param id The ID of the subscription to remove.
   */
  removeLocalSubs(id: number): void {
    this._channel.update((value) => ({
      ...value,
      stats: { ...value.stats, following: value.stats.following.filter((s) => s.id !== id) },
    }));
  }

  // API

  /**
   * CRUD operations for channels (admin or profile editing).
   */
  create(channel: IChannel): Observable<EntityResponseType> {
    return this.http.post<IChannel>(this.resourceUrl, channel, {
      observe: 'response',
    });
  }

  update(channel: IChannel): Observable<EntityResponseType> {
    return this.http.put<IChannel>(this.resourceUrl, channel, {
      observe: 'response',
    });
  }

  find(id: number): Observable<EntityResponseType> {
    return this.http.get<IChannel>(`${this.resourceUrl}/${id}`, { observe: 'response' });
  }

  findByUser(id: number): Observable<EntityResponseType> {
    return this.http.get<IChannel>(`${this.resourceUrl}/user/${id}`, { observe: 'response' });
  }

  query(req?: any): Observable<EntityArrayResponseType> {
    const options = createRequestOption(req);
    return this.http.get<IChannel[]>(this.resourceUrl, {
      params: options,
      observe: 'response',
    });
  }

  delete(id: number): Observable<HttpResponse<{}>> {
    return this.http.delete(`${this.resourceUrl}/${id}`, { observe: 'response' });
  }

  updateAvatar(file: File): Observable<EntityResponseType> {
    const data: FormData = new FormData();
    data.append('file', file);
    return this.http.put<IChannel>(`${this.resourceUrl}/upload-avatar`, data, {
      observe: 'response',
    });
  }

  updateBanner(file: File): Observable<EntityResponseType> {
    const data: FormData = new FormData();
    data.append('file', file);
    return this.http.put<IChannel>(`${this.resourceUrl}/upload-banner`, data, {
      observe: 'response',
    });
  }

  /**
   * Get all subscriptions for the authenticated user.
   */
  getSubscriptions(): Observable<HttpResponse<ISubscriptionDetailDTO[]>> {
    return this.http.get<ISubscriptionDetailDTO[]>(`${this.resourceUrl}/subscriptions`, {
      observe: 'response',
    });
  }

  /**
   * Follow a channel and return the created or existing channel.
   * @param channel contains the channel to subscribe to.
   */
  follow(channel: IChannel): Observable<HttpResponse<ISubscriptionDTO>> {
    return this.http.post<ISubscriptionDTO>(`${this.resourceUrl}/follow`, channel, {
      observe: 'response',
    });
  }

  /**
   * Unfollow a channel by its subscription ID.
   * @param id the ID of a subscription to remove.
   */
  unfollow(id: number): Observable<HttpResponse<{}>> {
    return this.http.delete(`${this.resourceUrl}/unfollow/${id}`, { observe: 'response' });
  }

  /**
   * Retrieve subscription statistics for a given channel.
   * @param channelId the ID of the channel to make the stats.
   */
  getStats(channelId: number): Observable<HttpResponse<IEngagementStats>> {
    return this.http.get<IEngagementStats>(`${this.resourceUrl}/stats/${channelId}`, {
      observe: 'response',
    });
  }
}
