"use client";

import { useEffect, useState } from "react";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

export function useKeyboardList({
  count,
  disabled = false,
  onOpen,
  onClose,
  onStep,
}: {
  count: number;
  disabled?: boolean;
  onOpen?: (index: number) => void;
  onClose?: () => void;
  onStep?: (nextIndex: number) => void;
}) {
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const clampedIndex = count === 0 ? -1 : activeIndex >= count ? count - 1 : activeIndex;

  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      const key = event.key;
      if (key === "j" || key === "ArrowDown") {
        if (count === 0) return;
        event.preventDefault();
        setActiveIndex((prev) => {
          const next = prev < 0 ? 0 : Math.min(count - 1, prev + 1);
          onStep?.(next);
          return next;
        });
      } else if (key === "k" || key === "ArrowUp") {
        if (count === 0) return;
        event.preventDefault();
        setActiveIndex((prev) => {
          const next = prev <= 0 ? 0 : prev - 1;
          onStep?.(next);
          return next;
        });
      } else if (key === "Enter" && clampedIndex >= 0 && clampedIndex < count) {
        event.preventDefault();
        onOpen?.(clampedIndex);
      } else if (key === "Escape") {
        if (onClose) {
          event.preventDefault();
          onClose();
        } else if (clampedIndex >= 0) {
          setActiveIndex(-1);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clampedIndex, count, disabled, onClose, onOpen, onStep]);

  return {
    activeIndex: clampedIndex,
    setActiveIndex,
  };
}
