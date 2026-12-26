import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiConfigService } from 'app/core/config/api-config.service';
import { createRequestOption } from 'app/core/request/request-util';
import { IFile } from 'app/entities/models/nk-file.model';
import { IFeedPageDTO, IPost, IPostDTO, ITrending } from 'app/entities/models/nk-post.model';
import { Observable } from 'rxjs';

export type EntityResponseType = HttpResponse<IPostDTO>;
export type EntityArrayResponseType = HttpResponse<IPostDTO[]>;

@Injectable({ providedIn: 'root' })
export class PostService {
  protected http = inject(HttpClient);
  protected resourceUrl = inject(ApiConfigService).buildApiUrl('news/v1', 'posts');

  create(post: IPost, medias: IFile[], covers: IFile[]): Observable<EntityResponseType> {
    const data: FormData = new FormData();

    Object.entries(post).forEach(([key, value]) => {
      if (value == null || key === 'id' || key === 'files') return;
      data.append(key, value instanceof Date ? value.toISOString() : String(value));
    });

    medias.forEach((m) => {
      data.append('medias', m.data);
    });

    const emptyFile = new File([''], 'empty.png', { type: 'image/png' });
    covers.forEach((c) => {
      data.append('covers', c?.data ?? emptyFile);
    });

    return this.http.post<IPostDTO>(this.resourceUrl, data, {
      observe: 'response',
    });
  }

  update(
    post: IPost,
    deletedFiles: IFile[],
    medias: IFile[],
    covers: IFile[]
  ): Observable<EntityResponseType> {
    const data: FormData = new FormData();

    Object.entries(post).forEach(([key, value]) => {
      if (value === null || value === undefined || key === 'files') return;

      data.append(key, value instanceof Date ? value.toISOString() : String(value));
    });

    deletedFiles.forEach((f) => {
      data.append('deletedFileIds', String(f.id));
    });

    medias.forEach((m) => {
      data.append('medias', m.data);
    });

    const emptyFile = new File([''], 'empty.png', { type: 'image/png' });
    covers.forEach((c) => {
      data.append('covers', c?.data ?? emptyFile);
    });

    return this.http.put<IPostDTO>(this.resourceUrl, data, {
      observe: 'response',
    });
  }

  partialUpdate(post: IPost): Observable<EntityResponseType> {
    return this.http.patch<IPostDTO>(`${this.resourceUrl}/${post.id}`, post, {
      observe: 'response',
    });
  }

  find(id: number): Observable<EntityResponseType> {
    return this.http.get<IPostDTO>(`${this.resourceUrl}/${id}`, {
      observe: 'response',
    });
  }

  feeds(req?: any): Observable<HttpResponse<IFeedPageDTO>> {
    const options = createRequestOption(req);
    return this.http.get<IFeedPageDTO>(`${this.resourceUrl}/feeds`, {
      params: options,
      observe: 'response',
    });
  }

  trending(): Observable<HttpResponse<ITrending>> {
    return this.http.get<ITrending>(`${this.resourceUrl}/trending`, {
      observe: 'response',
    });
  }

  delete(id: number): Observable<HttpResponse<{}>> {
    return this.http.delete(`${this.resourceUrl}/${id}`, {
      observe: 'response',
    });
  }
}
