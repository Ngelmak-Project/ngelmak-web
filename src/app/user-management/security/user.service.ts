import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Authentication } from 'app/core/auth/auth.model';
import { ApiConfigService } from 'app/core/config/api-config.service';
import { Observable } from 'rxjs';
import { EmailUpdateDTO, LoginUpdateDTO, PasswordChangeDTO, UserUpdateDTO } from './user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  protected http = inject(HttpClient);
  protected applicationConfigService = inject(ApiConfigService);

  protected resourceUrl = this.applicationConfigService.buildApiUrl('auth/v1', 'me');

  /**
   * Get user profile information of the connected user.
   */
  profile(): Observable<HttpResponse<Authentication>> {
    return this.http.get<Authentication>(this.resourceUrl, {
      observe: 'response',
    });
  }

  /**
   * Updates user profile information through a dedicated endpoint.
   *
   * @param userUpdate data transfer object containing user profile update information
   * @returns
   */
  update(userUpdate: UserUpdateDTO): Observable<any> {
    return this.http.put<Authentication>(this.resourceUrl, userUpdate, {
      observe: 'response',
    });
  }

  /**
   * Initiates a secure password change process for the user's channel.
   *
   * @param passwordChangeDTO data transfer object for password modification
   * @returns
   */
  changePassword(passwordChangeDTO: PasswordChangeDTO): Observable<any> {
    return this.http.post<Authentication>(`${this.resourceUrl}/password`, passwordChangeDTO, {
      observe: 'response',
    });
  }

  /**
   * Update email for the connected user.
   *
   * @param emailUpdateDTO data transfer object for email modification
   * @returns
   */
  updateEmail(emailUpdateDTO: EmailUpdateDTO): Observable<any> {
    return this.http.put<Authentication>(`${this.resourceUrl}/email`, emailUpdateDTO, {
      observe: 'response',
    });
  }

  /**
   * Update login for the connected user.
   *
   * @param loginUpdateDTO data transfer object for login modification
   * @returns
   */
  updateLogin(loginUpdateDTO: LoginUpdateDTO): Observable<any> {
    return this.http.post<Authentication>(`${this.resourceUrl}/login`, loginUpdateDTO, {
      observe: 'response',
    });
  }

  /**
   * Delete connected user channel.
   */
  delete(): Observable<any> {
    return this.http.delete(this.resourceUrl, {
      observe: 'response',
    });
  }

  /**
   * Uploads and updates the user's profile avatar/profile image.
   *
   * @param file image file selected for upload
   * @returns
   */
  uploadImage(file: File): Observable<any> {
    const data: FormData = new FormData();
    data.append('file', file);
    return this.http.put<Authentication>(`${this.resourceUrl}/avatar`, data, {
      observe: 'response',
    });
  }

  /**
   * Requests a specific authority/role for the connected user, along with a motivation for the request.
   * @param authorityName authority name the user request.
   * @param motivation short motivation text.
   */
  requestAuthority(authorityName: string, motivation: string): Observable<any> {
    return this.http.post(
      `${this.resourceUrl}/authorities`,
      { authorityName, motivation },
      { observe: 'response' },
    );
  }

  /**
   * Retrieves a list of authorities/roles that the connected user has requested but have not yet been granted or denied.
   */
  findRequestedAuthorities(): Observable<any[]> {
    return this.http.get<any[]>(`${this.resourceUrl}/authorities`);
  }
}
