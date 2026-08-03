import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { ThemeProvider } from '@/components/theme/theme-provider'
import './globals.css'

const _geistSans = Geist({ subsets: ['latin'] })
const _geistMono = Geist_Mono({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SwaggerFlow — OpenAPI Architecture Visualizer',
  description:
    'Transform any OpenAPI or Swagger specification into an interactive architecture diagram. Understand endpoints, schemas, auth flows, and business entities instantly.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: '#0B0F17',
}

const THEME_BOOTSTRAP = `try{var t=localStorage.getItem('swaggerflow:theme');var p=localStorage.getItem('swaggerflow:primary');var r=document.documentElement;if(t==='light'){r.classList.remove('dark');r.classList.add('light')}else{r.classList.add('dark');r.classList.remove('light')}if(p&&/^#[0-9a-f]{6}$/i.test(p)){r.style.setProperty('--primary',p);r.style.setProperty('--ring',p);r.style.setProperty('--chart-1',p);r.style.setProperty('--sidebar-primary',p);r.style.setProperty('--sidebar-ring',p)}}catch(e){}`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark bg-background" suppressHydrationWarning>
      <body className="antialiased font-sans">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <ThemeProvider>{children}</ThemeProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
