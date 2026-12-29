import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@/index.css'

export const metadata: Metadata = {
  title: 'Echo Bench',
  description: 'A mock MCP server with a live call log.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  )
}
