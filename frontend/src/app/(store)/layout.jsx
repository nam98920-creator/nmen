import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function StoreLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-on-surface">
      <Header />
      <main className="flex-grow">{children}</main>
      <Footer />
    </div>
  );
}
