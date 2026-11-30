/**
 * doodles.js — Delicate Hand-Doodled Scrapbook SVG Motifs
 * Strictly decorative (aria-hidden="true", pointer-events: none).
 * Organic, thin imperfect strokes in sage, muted terracotta, and soft blush.
 */
(function (global) {
  'use strict';

  const SkillTrack = (global.SkillTrack = global.SkillTrack || {});

  function flower(cls) {
    return `
      <svg class="doodle doodle-inline ${cls || ''}" width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M14 9.5C12.3 6.2 15.9 4.8 15.2 9.2" stroke="#D89F95" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M17.2 11.4C20.9 9.7 22.3 13.1 17.8 13.5" stroke="#D89F95" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M16.9 15.2C20.2 18.1 17.1 21 14.9 16.9" stroke="#D89F95" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M12.2 16.5C9.5 19.6 6.8 16.5 10.6 14.3" stroke="#D89F95" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M10.4 12.6C7 10.2 9.9 7.1 12.6 10.6" stroke="#D89F95" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="14" cy="13.4" r="2.1" stroke="#D99A68" stroke-width="1.4"/>
        <path d="M14 16.8C13.8 20.1 14.3 22.8 13.6 25.2" stroke="#6F9584" stroke-width="1.35" stroke-linecap="round"/>
        <path d="M13.9 21.4C11.4 20.6 10.3 19.2 10.6 18.2" stroke="#6F9584" stroke-width="1.3" stroke-linecap="round"/>
      </svg>
    `;
  }

  function sparkle(cls) {
    return `
      <svg class="doodle doodle-twinkle ${cls || ''}" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.8C12.3 8.1 13.8 9.9 19.2 10.4C13.9 11.1 12.4 13 12 18.4C11.5 13 10.1 11.1 4.8 10.5C10.1 9.9 11.6 8.1 12 2.8Z" stroke="#D99A68" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M18.6 16.5C18.8 18.1 19.4 18.7 21 18.9C19.4 19.2 18.8 19.8 18.6 21.4C18.3 19.8 17.7 19.2 16.2 18.9C17.7 18.7 18.3 18.1 18.6 16.5Z" stroke="#6F9584" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  function heart(cls) {
    return `
      <svg class="doodle doodle-inline ${cls || ''}" width="17" height="17" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <path d="M11.1 18.1C7.4 15.1 3.7 12.1 3.9 8.1C4.1 5.6 6.2 4.3 8.4 4.8C9.8 5.1 10.7 6.1 11.2 7.2C11.8 5.9 12.9 4.9 14.4 4.8C16.7 4.6 18.3 6.2 18.2 8.5C18 12.2 14.5 15.1 11.1 18.1Z" stroke="#C98A7F" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  function botanicalCorner(cls) {
    return `
      <svg class="doodle doodle-corner ${cls || ''}" width="64" height="64" viewBox="0 0 72 72" fill="none" aria-hidden="true">
        <path d="M14 62C22 45 34 31 54 16" stroke="#6F9584" stroke-width="1.35" stroke-linecap="round"/>
        <path d="M27 41C21 37 19 30 23 26C28 28 30 34 27 41Z" stroke="#6F9584" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M35 33C42 35 47 31 46 25C41 25 36 28 35 33Z" stroke="#6F9584" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M44 23C40 18 41 12 46 10C49 14 49 19 44 23Z" stroke="#D99A68" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="57" cy="13" r="1.8" stroke="#D89F95" stroke-width="1.3"/>
      </svg>
    `;
  }

  function curvedArrow(cls) {
    return `
      <svg class="doodle doodle-arrow ${cls || ''}" width="68" height="36" viewBox="0 0 84 44" fill="none" aria-hidden="true">
        <path d="M6 31C24 12 52 10 74 22" stroke="#6F9584" stroke-width="1.45" stroke-linecap="round" stroke-dasharray="3.5 4.5"/>
        <path d="M67 15L75.5 22.5L65.5 26" stroke="#6F9584" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  function handUnderline(cls) {
    return `
      <svg class="doodle doodle-underline ${cls || ''}" viewBox="0 0 210 14" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path d="M3 8.5C44 4.2 104 11.4 156 6.4C178 4.4 195 7.2 207 5.8" stroke="#D99A68" stroke-width="1.75" stroke-linecap="round"/>
      </svg>
    `;
  }

  function squigglyDivider(cls) {
    return `
      <div class="doodle-divider ${cls || ''}" aria-hidden="true">
        <svg width="240" height="18" viewBox="0 0 240 18" fill="none">
          <path d="M4 9C14 3.5 24 14.5 34 9C44 3.5 54 14.5 64 9C74 3.5 84 14.5 94 9C104 3.5 114 14.5 124 9C134 3.5 144 14.5 154 9C164 3.5 174 14.5 184 9C194 3.5 204 14.5 214 9C224 3.5 231 12 236 9" stroke="#6F9584" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round"/>
          <circle cx="120" cy="9" r="2.2" fill="#FAF0ED" stroke="#D89F95" stroke-width="1.3"/>
        </svg>
      </div>
    `;
  }

  function dottedConnector(cls) {
    return `
      <div class="doodle-connector ${cls || ''}" aria-hidden="true">
        <svg width="96" height="28" viewBox="0 0 96 28" fill="none">
          <path d="M6 4C26 22 68 6 88 22" stroke="#D99A68" stroke-opacity="0.6" stroke-width="1.45" stroke-linecap="round" stroke-dasharray="2 5"/>
          <path d="M82 23.5L89.5 22.8L86.2 16" stroke="#D99A68" stroke-opacity="0.65" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
    `;
  }

  SkillTrack.Doodles = {
    flower,
    sparkle,
    heart,
    botanicalCorner,
    curvedArrow,
    handUnderline,
    squigglyDivider,
    dottedConnector
  };
})(window);
