import { createActiveAccountSession } from '../core/identity/active-account';
import { browserIdentity } from '../core/identity/browser';

export const browserActiveAccount = createActiveAccountSession({
  identity: browserIdentity,
});
