import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="text-xl font-bold text-surface-900">Page not found</h2>
      <p className="text-sm text-surface-500 max-w-md">
        The page you are looking for does not exist or was moved.
      </p>
      <Link href="/" className="btn-brand px-5 py-2.5 text-sm font-bold">
        Go home
      </Link>
    </div>
  );
}
