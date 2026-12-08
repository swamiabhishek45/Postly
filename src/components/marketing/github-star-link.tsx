"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Star } from "lucide-react";

const REPO = "swamiabhishek45/Postly";
const REPO_URL = `https://github.com/${REPO}`;

/**
 * Dark GitHub tile: the Invertocat turns into a gold star with two sparkles on hover or focus,
 * and the live star count slides in once GitHub answers (the link works without it).
 */
export function GitHubStarLink() {
  const [stars, setStars] = useState<number>();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();
    async function loadStars() {
      const response = await fetch(`https://api.github.com/repos/${REPO}`, { signal: controller.signal });
      if (!response.ok) return;
      const { stargazers_count: count } = await response.json();
      if (Number.isSafeInteger(count) && count >= 0) setStars(count);
    }
    // The link still works while GitHub is unavailable, rate-limited or the repo is private.
    void loadStars().catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <motion.a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer"
      className="nav-github"
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
    >
      <span className="github-morph" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
        <img src="/landing/github.svg" width={20} height={20} alt="" />
        <Star size={22} fill="currentColor" />
      </span>
      <span className="sr-only">Star Postly on GitHub</span>
      {stars !== undefined && (
        <span className="star-count">
          <span className="star-digits">{stars.toLocaleString()}</span>
          <span className="sr-only"> stars</span>
        </span>
      )}
    </motion.a>
  );
}
