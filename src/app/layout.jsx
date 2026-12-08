import { Providers } from '@/components/Providers';
import './globals.css';
export const metadata = {
    title: 'BloodBridge: real-time blood donation network',
    description: 'BloodBridge connects patients, donors and verified hospitals in real time so no one waits for blood.',
    manifest: '/manifest.webmanifest',
    icons: {
        icon: '/favicon.svg',
        apple: '/icon-192.png',
    },
    appleWebApp: {
        capable: true,
        statusBarStyle: 'default',
    },
};
export const viewport = {
    themeColor: '#b01f24',
};
export default function RootLayout({ children }) {
    return (<html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
                __html: "try { if (localStorage.getItem('bloodbridge-theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch (error) { console.warn('Unable to restore the saved theme preference.', error); }",
            }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com"/>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous"/>
        <link href="https://fonts.googleapis.com/css2?family=Kaushan+Script&family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet"/>
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>);
}
