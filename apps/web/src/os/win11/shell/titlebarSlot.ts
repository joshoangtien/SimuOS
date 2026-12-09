import { createContext, useContext } from 'react';

/** Element in the window title bar an app can portal its tabs into (apps with `tabbedTitlebar`). */
export const TitlebarSlot = createContext<HTMLElement | null>(null);
export const useTitlebarSlot = () => useContext(TitlebarSlot);
