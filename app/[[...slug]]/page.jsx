import dynamic from 'next/dynamic';

const ReactAppMount = dynamic(() => import('../../src/components/ReactAppMount'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-[#d4edff] text-sm font-medium text-slate-700">
      Loading Crafty...
    </div>
  ),
});

export default function CatchAllReactPage() {
  return <ReactAppMount />;
}
