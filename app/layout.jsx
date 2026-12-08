import '../src/index.css';

export const metadata = {
  title: 'Crafty — Indian Handicraft & GI Guide',
  description: 'Crafty — Indian Handicraft Authenticity & Geographical Indication Guide.',
  icons: {
    icon: '/logo.svg',
  },
};

export const viewport = {
  themeColor: '#bae6fd',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#cde9ff] text-slate-900 antialiased selection:bg-sky-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
