import { useId } from 'react';
import styles from './ReviewArtwork.module.css';

export function RatingStars({ rating }: { rating: number }) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return <span className={styles.stars} role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map(star => <svg key={star} aria-hidden="true" viewBox="0 0 20 20"
      fill={star <= rating ? '#df9039' : 'none'}>
      <path stroke="#b86a26" strokeWidth="1" strokeLinejoin="round" d="M10.2 1.1 12.8 7 19 7.4 14 11.7 15.5 18.1 9.9 14.9 4.3 18.2 5.5 11.9 1 7.4 7.3 6.9Z" />
    </svg>)}
  </span>;
}

function Shadow() {
  return <path fill="none" stroke="#9e8670" strokeWidth="1.8" opacity=".44"
    d="M26 110l22-4-17 7 41-6-26 7 48-6-34 7 54-7-29 7 52-8-20 7 30-5M119 115l18-2" />;
}

function Spark({ transform }: { transform: string }) {
  return <path transform={transform} stroke="#b55564" strokeWidth="2.1" fill="none" d="M1 2 0-10M5 5 12-3M6 11 16 10" />;
}

function Cassette() {
  return <g stroke="#492e2e" strokeWidth="2.5">
    <Shadow />
    <g transform="rotate(-8 83 74)">
      <path d="M28 42Q28 36 36 36L126 37Q135 36 135 44L134 100Q134 106 128 106L35 105Q28 105 29 98Z" fill="#a74858" />
      <path d="M25 38Q24 31 32 31L125 32Q132 32 131 40L131 94Q132 101 126 101L32 100Q24 101 25 94Z" fill="#e89697" />
      <path d="M31 40Q31 37 35 37L122 38Q126 38 125 42L124 76L32 76Z" fill="#fff0ce" strokeWidth="1.7" />
      <path d="M32 66 124 66V76H32Z" fill="#e1a25c" stroke="none" />
      <path d="M42 45 91 46M42 50 77 51" stroke="#a45a61" strokeWidth="1.8" />
      <path d="M51 58H106C118 58 119 75 106 75L51 74C39 74 39 58 51 58Z" fill="#483638" />
      <circle cx="53" cy="66" r="5.4" fill="#faf4e6" strokeWidth="1.4" />
      <circle cx="105" cy="66" r="5.2" fill="#faf4e6" strokeWidth="1.4" />
      <path d="M68 62H91V70H68Z" fill="#89a896" strokeWidth="1.2" />
      <path d="M41 100 49 84 107 84 115 101Z" fill="#eeb69b" strokeWidth="1.8" />
      <path d="M59 95v-3M96 96v-4M33 90v-1M124 91v-1" strokeWidth="4" />
      <path d="M85 4v19c-1-7-17-3-12 4q4 5 12-2L86 9 108 6 107 18c-5-4-15 0-12 5q2 5 12 0L109 0Z" fill="#8e3452" stroke="#8e3452" transform="translate(20 5)" strokeWidth="1.2" />
      <path d="M31 79 99 80M34 34 78 34M29 49V69" stroke="#fff9e8" strokeWidth="1.4" />
    </g>
    <Spark transform="translate(25 34) scale(-.86 .86)" />
    <path fill="#dc7689" stroke="#9f3755" d="M70 24Q48 19 54 11Q57 7 63 13Q66 2 72 8Q75 13 70 24Z" strokeWidth="1.5" />
  </g>;
}

function Envelope() {
  return <g stroke="#4d3434" strokeWidth="2.6">
    <Shadow />
    <g transform="rotate(7 82 75)">
      <path d="M37 48 81 13Q85 10 89 14L138 49 137 102 37 103Z" fill="#e6a887" />
      <path d="M48 77 49 21 121 18 124 86Z" fill="#fff8eb" />
      <path d="M63 34 105 32M62 41 95 40M62 49 109 46" stroke="#b28b78" opacity=".89" strokeWidth="2.1" />
      <path d="M35 47 88 80 138 48 137 103 36 104Z" fill="#f3c697" />
      <path d="M37 103 77 71Q85 65 94 71L137 103" fill="#fce1b4" />
      <path d="M42 100 72 77M93 76 125 97M42 54 46 56" stroke="#fff8e5" strokeWidth="2.4" />
      <path d="M87 86C50 65 78 46 85 66 97 45 115 66 87 86Z" fill="#db7481" stroke="#8e3454" strokeWidth="2" />
      <path d="M74 65 80 61M76 71 84 66" stroke="#f1a6a5" />
    </g>
    <Spark transform="translate(136 36) scale(.9 .9)" />
    <path d="M29 50Q13 38 17 32Q22 28 25 35Q29 25 34 32Q38 37 29 50Z" fill="#d97789" stroke="#a44758" strokeWidth="1.9" />
  </g>;
}

function Cat() {
  const patternId = useId();
  return <g stroke="#403132" fill="none" strokeWidth="2.6">
    <defs>
      <pattern id={patternId} width="32" height="28" patternUnits="userSpaceOnUse" stroke="none">
        <path fill="#d46569" d="M8 0 15 7 8 14 1 7Z" />
        <path fill="#8baa8d" d="M24 0 31 7 24 14 17 7Z" />
        <path fill="#eaa03a" d="M0 14 7 21 0 28ZM32 14v14l-7-7Z" />
        <path fill="#ac7594" d="M16 14 23 21 16 28 9 21Z" />
      </pattern>
    </defs>
    <Shadow />
    <path d="M125 90C170 83 147 42 142 60Q146 86 119 78Z" fill="#e6a767" />
    <path d="M39 55 129 51 124 103 77 113 40 100Z" fill="#e4b078" />
    <path d="M54 55 54 20 74 31Q88 26 97 30L113 17 115 46Q126 65 104 69L65 72Q47 71 54 55Z" fill="#efc282" />
    <path d="M60 38 59 29 68 35M103 33 110 25 110 36" fill="#d8777e" stroke="none" />
    <path d="M79 31 81 39M87 31v7M96 32l-2 6" stroke="#9c603d" strokeWidth="2.6" />
    <path d="M67 49q4-7 9 0M94 48q4-7 9 0M84 51l3 0-1 2-2-2M85 54q-3 7-7 2M85 54q3 7 7 2M59 53l-16-4M61 57l-16 1M110 51l15-5M110 56l17-1" strokeWidth="2" />
    <path d="M60 55h7M102 54l5-1" stroke="#d87376" strokeWidth="3" />
    <path d="M35 56 81 70 134 56 126 99 81 112 39 102Z" fill="#fbdbac" />
    <path d="M39 65 80 77 131 63 128 95 81 106 40 96Z" fill={`url(#${patternId})`} stroke="none" />
    <path d="M80 71 81 111M35 56l-12 15 39 16 18-17M134 56l10 12-46 18-18-16" fill="#e79989" />
    <path d="M53 65q-2-11 7-10 11 2 7 12-5 6-14-2ZM100 68q-4-12 7-13 10 0 6 10-5 7-13 3Z" fill="#fff0d2" strokeWidth="2.1" />
    <Spark transform="translate(39 36) scale(-1 1)" />
    <path d="M124 32C105 8 131 9 127 20 140 7 144 28 124 32Z" fill="#d96e81" stroke="#a24451" strokeWidth="1.7" />
  </g>;
}

function Cake() {
  return <g stroke="#493235" strokeWidth="2.5">
    <Shadow />
    <path d="M47 48Q65 36 124 47L126 92Q99 111 47 95Z" fill="#f1b083" />
    <path d="M48 61Q84 80 124 60V72Q95 90 48 73Z" fill="#fff0ce" />
    <path d="M47 47C27 84 54 67 58 61Q65 53 70 69C82 104 91 65 94 65Q101 59 105 69Q115 81 121 66C144 78 133 48 124 46Q75 28 47 47Z" fill="#e58e99" />
    <path d="M30 92Q83 113 143 90C133 114 53 118 30 92Z" fill="#a9bfa3" />
    <path d="M78 51 76 23H91L93 51Z" fill="#fff6de" />
    <path d="M78 31 90 26M78 43l14-8M85 50 91 46" stroke="#bf6665" />
    <path d="M83 22Q72 17 86 2Q99 19 83 22Z" fill="#eba541" />
    <path d="M61 47 64 49M106 53l4-3M54 56l-2-2M79 60l1 4M113 58h-3" stroke="#fff7ed" strokeWidth="3" />
    <Spark transform="translate(120 27)" />
    <Spark transform="translate(50 29) scale(-1 1)" />
  </g>;
}

function Heart() {
  return <g stroke="#8f3454" strokeWidth="2.7">
    <Shadow />
    <path d="M76 102C-25 15 80-1 85 45 123-16 183 73 76 102Z" fill="#e59095" />
    <path d="M41 49Q44 22 62 28M48 49l3-7M112 83l12-14" stroke="#fff4e6" strokeWidth="4" fill="none" />
    <Spark transform="translate(125 30) scale(.8 .8)" />
    <path d="M115 44Q91 17 103 11Q111 6 116 21Q125 5 132 17Q139 23 115 44Z" fill="#f8bc8b" strokeWidth="2" />
  </g>;
}

function illustrationFor(slug?: string) {
  switch (slug) {
    case 'melody-secret': return <Cassette />;
    case 'promises-i-made': return <Cat />;
    case 'valentine-edition': return <Cake />;
    case 'warm-of-kiss': return <Heart />;
    case 'hold-me-close':
    default: return <Envelope />;
  }
}

export function GiftDrawing({ slug }: { slug?: string }) {
  const pencilId = useId();
  return <svg aria-hidden="true" data-gift-drawing={slug ?? 'envelope'} viewBox="0 0 170 130" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <filter id={pencilId} x="-10%" y="-15%" width="120%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="21" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.75" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
    <g filter={`url(#${pencilId})`}>{illustrationFor(slug)}</g>
  </svg>;
}
