"use client";
import { createContext, useContext } from "react";
/** Abre a conversa por voz com a Nova de qualquer tela. */
export const NovaCtx = createContext<() => void>(() => undefined);
export const useNova = () => useContext(NovaCtx);
