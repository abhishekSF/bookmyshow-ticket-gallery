import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap page-head">
      <h1>That page is not in the log</h1>
      <p>
        <Link href="/films">Browse the archive</Link> or <Link href="/halls">pick a screen</Link>.
      </p>
    </div>
  );
}
