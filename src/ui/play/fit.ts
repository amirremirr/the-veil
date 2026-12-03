import { createContext } from 'react';

/**
 * V12.1 (D-250): how hard the stage is squeezing a full screen. 0 to 3 shrink the characters; at 4 the
 * "Last round" note above the rows keeps one line (its full text stays in the title).
 */
export const FitContext = createContext(0);
export const FIT_MAX = 4;
