import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Catálogo de Productos UPC',
  description: 'Gestión del catálogo de productos UPC',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // Extensiones del navegador (Ember Inspector, Grammarly) agregan atributos a <html> y <body> antes de hidratar.
    // suppressHydrationWarning solo ignora los atributos de estos dos elementos, no los de sus hijos.
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
