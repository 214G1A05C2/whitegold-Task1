export const metadata = {
  title: "White & Gold Leads API",
  description: "Real estate leads API assessment",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 40, lineHeight: 1.5 }}>
        {children}
      </body>
    </html>
  );
}
