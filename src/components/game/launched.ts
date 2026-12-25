import { createContext } from "react";

/** False while the opening screen still covers the game, so entrances wait until they can be seen. */
export const Launched = createContext(true);
