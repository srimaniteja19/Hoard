"use client";

import { useEffect, useId } from "react";

/**
 * Shared accessible modal hook: binds Escape key to close while open
 * and generates stable aria-labelledby IDs.
 */
export function useModalDialog(isOpen: boolean, onClose: () => void) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return { titleId };
}
