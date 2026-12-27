import clsx from 'clsx';
import { useId } from 'react';
import { Link } from '@/i18n/navigation';

export function Symbole({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={clsx('shrink-0', className)}>
      <clipPath id={id}>
        <circle cx="50" cy="50" r="43" />
      </clipPath>
      <circle cx="50" cy="50" r="50" className="fill-night-congo" />
      <circle cx="50" cy="50" r="46.5" fill="none" strokeWidth="3" className="stroke-gold-ring" />
      <g clipPath={`url(#${id})`}>
        <path d="M0 72C16 50 32 44 50 52C66 60 82 58 100 48V100H0Z" className="fill-wave-yellow" />
        <path d="M0 79C18 59 34 54 52 61C68 68 84 64 100 56V100H0Z" className="fill-wave-red" />
        <path d="M0 88C22 70 38 67 56 72C72 77 86 70 100 63V100H0Z" className="fill-wave-blue" />
      </g>
    </svg>
  );
}

export function LogoAccueil({ className }: { className?: string }) {
  return (
    <Link href="/" className={clsx('flex items-center gap-2 font-bold', className)}>
      <Symbole className="size-8.5" />
      <span data-exempt-contraste className="text-[1.25rem] tracking-tight whitespace-nowrap">
        Congo <span className="text-primary">Exchange</span>
      </span>
    </Link>
  );
}

export function Vague({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden className={clsx('block w-full', className)}>
      <path d="M0 42C330 -22 640 92 1000 0V100H0Z" className="fill-wave-yellow" />
      <path d="M0 62C330 2 640 104 1000 24V100H0Z" className="fill-wave-red" />
      <path d="M0 80C330 26 640 118 1000 46V100H0Z" className="fill-wave-blue" />
    </svg>
  );
}
