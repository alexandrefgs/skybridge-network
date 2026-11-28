import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SystemStatus } from './status.models';

@Injectable({ providedIn: 'root' })
export class StatusService {
  private readonly http = inject(HttpClient);

  get(): Observable<SystemStatus> {
    return this.http.get<SystemStatus>('/api/public/status');
  }
}