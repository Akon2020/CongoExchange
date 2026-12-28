import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';
import { Link } from '@/i18n/navigation';

export function LienRetour({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="flex min-h-12 w-fit items-center gap-2 text-label">
      <ArrowLeftIcon className="size-4.5" weight="bold" aria-hidden />
      {children}
    </Link>
  );
}
