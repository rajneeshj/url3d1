import Experience from '@/components/Experience';
import { Footer, Header } from '@/components/Chrome';
import { storyboard } from '@/lib/data';

export default function Home() {
  return (
    <>
      <Header />
      <Experience scenes={storyboard.scenes} theme={storyboard.theme} />
      <Footer />
    </>
  );
}
