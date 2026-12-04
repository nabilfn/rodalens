export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-semibold tracking-tight text-obsidian ${className}`}>
      rodalens<span className="text-titanium">.</span>
    </span>
  );
}

export function Tagline() {
  return <p className="text-sm text-titanium">Your car. Your clarity.</p>;
}
