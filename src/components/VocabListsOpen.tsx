"use client";

import { useEffect } from "react";

/**
 * The vocabulary page's word lists are open as the server sends them, so that without JavaScript the
 * page is its word lists. Once the page runs, the practice buttons come first and each list folds away,
 * one click from being read.
 */
export function VocabListsOpen() {
  useEffect(() => {
    for (const d of document.querySelectorAll<HTMLDetailsElement>("details[data-vocab-list]")) d.open = false;
  }, []);
  return null;
}
