import type { ReactNode } from 'react';

export interface PageChrome {
  readonly leading?: ReactNode;
  readonly title?: string;
  readonly actions?: ReactNode;
}

export interface PageModel extends PageChrome {
  readonly content: ReactNode;
  readonly overlays?: ReactNode;
}

export type RenderPage = (model: PageModel) => ReactNode;
