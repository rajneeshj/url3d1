import { notFound } from 'next/navigation';
import { Footer, Header } from '@/components/Chrome';
import { asset, pageBySlug, storyboard } from '@/lib/data';

export const dynamicParams = false;

export function generateStaticParams() {
  return storyboard.pages.map((p) => ({ slug: p.slug.split('/') }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const entry = pageBySlug(slug.join('/'));
  return entry ? { title: entry.page.title, description: entry.page.description || undefined } : {};
}

// Group consecutive list items into one list so the page reads like the original.
function Blocks({ blocks }) {
  const out = [];
  let list = null;
  blocks.forEach((b, i) => {
    if (b.type === 'li') {
      if (!list) out.push((list = { list: [] }));
      list.list.push(b.text);
      return;
    }
    list = null;
    out.push(b);
  });
  return out.map((b, i) =>
    b.list ? (
      <ul key={i}>{b.list.map((t, j) => <li key={j}>{t}</li>)}</ul>
    ) : /^h[3-6]$/.test(b.type) ? (
      <h3 key={i}>{b.text}</h3>
    ) : b.type === 'blockquote' ? (
      <blockquote key={i}>{b.text}</blockquote>
    ) : (
      <p key={i}>{b.text}</p>
    ),
  );
}

export default async function Article({ params }) {
  const { slug } = await params;
  const entry = pageBySlug(slug.join('/'));
  if (!entry) notFound();
  const { page, heroImage } = entry;
  const sections = page.sections.filter((s) => s.heading !== 'Visit Us' || s.blocks.length);
  const title = page.h1?.[0] || sections[0]?.heading || page.title;
  return (
    <>
      <Header />
      <article className="article">
        <div className="article-hero" style={heroImage ? { backgroundImage: `url(${asset(heroImage)})` } : undefined}>
          <h1 className="display">{title}</h1>
          {page.description && <p className="lead">{page.description}</p>}
        </div>
        <div className="article-body">
          {sections.map((s, i) => (
            <section key={i}>
              {s.heading && s.heading !== title && <h2>{s.heading}</h2>}
              <Blocks blocks={s.blocks} />
              {s.images
                .filter((im) => im.file && (im.width || 0) >= 300)
                .slice(0, 2)
                .map((im, j) => (
                  <img key={j} src={asset(im.file)} alt={im.alt || ''} loading="lazy" />
                ))}
            </section>
          ))}
        </div>
      </article>
      <Footer />
    </>
  );
}
