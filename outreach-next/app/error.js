'use client';
export default function Error({ error, reset }) {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-[18px] bg-gradient-to-br from-accent-light to-accent text-xl font-bold text-white">JO</div>
        <h1 className="text-[22px] font-bold tracking-tight">Something went wrong</h1>
        <p className="muted mt-2 text-sm">A page hiccup — your sends are not affected.</p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button className="btn-primary" onClick={() => reset()}>Try again</button>
          <a className="btn-ghost" href="/">Go home</a>
        </div>
      </div>
    </div>
  );
}
