import { asset, site, storyboard, text } from '@/lib/data';

const local = (href) => {
  try {
    const u = new URL(href, site.source);
    return u.origin === new URL(site.source).origin ? (u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`) : href;
  } catch {
    return href;
  }
};

export function Header() {
  const b = site.business || {};
  const nav = storyboard.nav || [];
  const cta = nav.find((n) => /schedule|book|appointment|contact/i.test(text(n.label)));
  const links = nav.filter((n) => n !== cta && !/^home$/i.test(text(n.label)));
  return (
    <header className="site-header">
      <a href="/" className="logo" aria-label={b.name}>
        {b.logo?.file ? <img src={asset(b.logo.file)} alt={b.logo.alt || b.name} /> : <span>{b.name}</span>}
      </a>
      <nav aria-label="Main">
        {links.map((n, i) => (
          <a key={i} href={local(n.href)}>
            {text(n.label)}
          </a>
        ))}
      </nav>
      {cta && (
        <a className="btn btn--primary btn--small" href={local(cta.href)}>
          {text(cta.label)}
        </a>
      )}
    </header>
  );
}

export function Footer() {
  const b = site.business || {};
  return (
    <footer className="site-footer">
      <div>
        <strong>{b.name}</strong>
        {b.address && <p>{b.address}</p>}
        {b.phones?.[0] && (
          <p>
            <a href={`tel:${b.phones[0].replace(/[^\d+]/g, '')}`}>{b.phones[0]}</a>
          </p>
        )}
      </div>
      {b.social?.length > 0 && (
        <ul className="social">
          {b.social.map((s) => (
            <li key={s}>
              <a href={s} target="_blank" rel="noopener">
                {new URL(s).hostname.replace(/^www\./, '').split('.')[0]}
              </a>
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}

export { local };
