import '../src/index.css';

export const metadata = {
  title: 'Crafty — ODOP Handicraft Authenticity & GI Guide',
  description: 'Crafty — Indian Handicraft Authenticity & ODOP Geographical Indication Guide.',
  icons: {
    icon: '/logo.svg',
  },
};

export const viewport = {
  themeColor: '#06161d',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#06161d] text-[#e7f4f6] antialiased selection:bg-teal-400 selection:text-[#041418]">
        {children}
      </body>
    </html>
  );
}
