'use client';

import { Box } from '@mui/material';
import { useEffect, useState } from 'react';

const STICK = '#9c6b3c';
const LEAF = '#86c46a';
const BAR = '#8f989e';
const PLATE_LIGHT = '#7d878f';
const PLATE_DARK = '#5b646b';
const BODY_OFFSET = 44;
const BAR_DROP = 48;
const LOOP_DURATION = 2.4;

type Point = readonly [number, number];
type ArmShape = readonly [Point, Point, Point];

const LEFT_ARM_UP: ArmShape = [
  [236, 232],
  [178, 200],
  [158, 76],
];
const LEFT_ARM_DOWN: ArmShape = [
  [236, 232],
  [170, 258],
  [158, 124],
];
const RIGHT_ARM_UP: ArmShape = [
  [258, 204],
  [322, 192],
  [354, 76],
];
const RIGHT_ARM_DOWN: ArmShape = [
  [258, 204],
  [326, 246],
  [354, 124],
];

function easeInOut(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - (-2 * value + 2) ** 2 / 2;
}

function liftAt(cycle: number): number {
  if (cycle < 0.1) {
    return 0;
  }
  if (cycle < 0.45) {
    return easeInOut((cycle - 0.1) / 0.35);
  }
  if (cycle < 0.55) {
    return 1;
  }
  if (cycle < 0.9) {
    return easeInOut(1 - (cycle - 0.55) / 0.35);
  }
  return 0;
}

function armPath(up: ArmShape, down: ArmShape, lift: number): string {
  return up
    .map(([upX, upY], index) => {
      const [downX, downY] = down[index]!;
      const x = upX + (downX - upX) * lift;
      const y = upY + (downY - upY) * lift;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

export function LifterLoop() {
  const [lift, setLift] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduceMotion) {
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const cycle =
        ((now - start) % (LOOP_DURATION * 1000)) / (LOOP_DURATION * 1000);
      setLift(liftAt(cycle));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <Box
      aria-hidden
      sx={{ width: 'min(290px, 80vw)', aspectRatio: '464 / 436', mx: 'auto' }}
    >
      <svg viewBox="24 50 464 436" width="100%" height="100%" fill="none">
        <g transform={`translate(0 ${BODY_OFFSET})`}>
          <g
            stroke={STICK}
            strokeWidth="18"
            strokeLinecap="butt"
            strokeLinejoin="miter"
            fill="none"
          >
            <line x1="198" y1="322" x2="152" y2="428" />
            <polyline points="198,322 246,368 272,428" />
            <polyline points="198,322 190,298 286,162" />
            <line x1="190" y1="298" x2="146" y2="274" strokeWidth="10" />
            <line x1="258" y1="212" x2="312" y2="246" strokeWidth="12" />
            <path d={armPath(LEFT_ARM_UP, LEFT_ARM_DOWN, lift)} />
            <path d={armPath(RIGHT_ARM_UP, RIGHT_ARM_DOWN, lift)} />
          </g>
          <g fill={LEAF}>
            <ellipse
              cx="128"
              cy="262"
              rx="46"
              ry="18"
              transform="rotate(20 128 262)"
            />
            <ellipse
              cx="342"
              cy="240"
              rx="52"
              ry="20"
              transform="rotate(-25 342 240)"
            />
          </g>
        </g>

        <g transform={`translate(0 ${lift * BAR_DROP})`}>
          <rect x="64" y="130" width="384" height="18" fill={BAR} />
          <rect x="86" y="122" width="10" height="34" fill={STICK} />
          <rect x="416" y="122" width="10" height="34" fill={STICK} />
          <rect x="96" y="102" width="16" height="74" fill={PLATE_LIGHT} />
          <rect x="400" y="102" width="16" height="74" fill={PLATE_LIGHT} />
          <rect x="112" y="84" width="24" height="110" fill={PLATE_DARK} />
          <rect x="376" y="84" width="24" height="110" fill={PLATE_DARK} />
        </g>
      </svg>
    </Box>
  );
}
