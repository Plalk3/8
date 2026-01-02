import { useState, useCallback } from 'react';

export const useUndoRedo = (initialSnapshot?: string) => {
  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);

  const takeSnapshot = useCallback((snapshot: string) => {
    setHistory((prev) => {
        // Avoid duplicate consecutive snapshots
        if (prev.length > 0 && prev[prev.length - 1] === snapshot) return prev;
        return [...prev.slice(-19), snapshot];
    });
    setFuture([]);
  }, []);

  const undo = useCallback((currentSnapshot: string, applySnapshot: (val: string) => void) => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const rest = prev.slice(0, -1);
      setFuture((f) => [currentSnapshot, ...f]);
      applySnapshot(last);
      return rest;
    });
  }, []);

  const redo = useCallback((currentSnapshot: string, applySnapshot: (val: string) => void) => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      const rest = prev.slice(1);
      setHistory((h) => [...h, currentSnapshot]);
      applySnapshot(next);
      return rest;
    });
  }, []);

  return { 
    takeSnapshot, 
    undo, 
    redo, 
    canUndo: history.length > 0, 
    canRedo: future.length > 0 
  };
};
