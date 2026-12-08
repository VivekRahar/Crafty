import dynamic from 'next/dynamic';

const ReactAppMount = dynamic(() => import('../../src/components/ReactAppMount'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-[#06161d] text-sm text-[#8cb5bd]">
      Loading Crafty...
    </div>
  ),
});

export default function CatchAllReactPage() {
  return <ReactAppMount />;
}
