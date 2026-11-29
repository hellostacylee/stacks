import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Stacks — Personal knowledge library', description: 'A quiet place for the things worth keeping.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html> }
