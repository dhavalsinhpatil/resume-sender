'use client';
import { Btn, Card } from '@/components/ui';

export default function AppError({ reset }) {
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <div className="text-[19px] font-bold tracking-tight">This screen couldn't load</div>
      <p className="muted mt-2 text-sm">Your sends keep running. Please try again.</p>
      <div className="mt-5 flex justify-center gap-2"><Btn onClick={() => reset()}>Try again</Btn><Btn variant="ghost" href="/dashboard">Dashboard</Btn></div>
    </Card>
  );
}
