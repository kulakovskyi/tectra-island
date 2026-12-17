import { Provider } from '@angular/core';
import { WorldContextService } from '../services/world-context.service';

export function provideWorldContext(): Provider[] {
  return [WorldContextService];
}
