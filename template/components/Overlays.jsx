// DOM layer of each scene: real HTML text over the 3D canvas, so it stays readable by search engines
// and screen readers. Each section sets --p (0 to 1) as you scroll; CSS turns that into motion.
import { asset, site, text } from '@/lib/data';

function Ctas({ ctas, invert }) {
  if (!ctas?.length) return null;
  return (
    <div className="ctas">
      {ctas.map((c, i) => (
        <a key={i} href={c.href} className={`btn ${i === 0 ? 'btn--primary' : invert ? 'btn--ghost-light' : 'btn--ghost'}`}>
          {text(c.label)}
        </a>
      ))}
    </div>
  );
}

const Eyebrow = ({ v }) => (v ? <p className="eyebrow">{text(v)}</p> : null);

function Hero({ c }) {
  return (
    <div className="ov ov--hero fade-out">
      {c.badge && <p className="badge">{text(c.badge)}</p>}
      <h1 className="display">{text(c.heading)}</h1>
      {c.subheading && <p className="lead">{text(c.subheading)}</p>}
      <Ctas ctas={c.ctas} invert />
      <span className="scroll-hint" aria-hidden="true" />
    </div>
  );
}

function TextRevealOv({ c }) {
  const words = text(c.body).split(' ');
  return (
    <div className="ov ov--center">
      <Eyebrow v={c.eyebrow} />
      {c.heading && <h2 className="h2">{text(c.heading)}</h2>}
      <p className="statement">
        {words.map((w, i) => (
          <span key={i} style={{ '--i': i / words.length }}>
            {w}{' '}
          </span>
        ))}
      </p>
    </div>
  );
}

function ServiceRingOv({ c }) {
  return (
    <div className="ov ov--side">
      <div className="panel fade-in">
        <Eyebrow v={c.eyebrow} />
        <h2 className="h2">{text(c.heading)}</h2>
        {c.body && <p>{text(c.body)}</p>}
        <ul className="legend">
          {(c.groups || []).map((g, i) => (
            <li key={i} style={{ '--g': i }}>
              {text(g.title)} <span>{g.items.length}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="sr-only">
        {(c.groups || []).map((g, i) => (
          <div key={i}>
            <h3>{text(g.title)}</h3>
            <ul>{g.items.map((it, j) => <li key={j}>{text(it)}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function PortraitOv({ c }) {
  return (
    <div className="ov ov--right">
      <div className="panel fade-in">
        <Eyebrow v={c.eyebrow} />
        <h2 className="h2">{text(c.heading)}</h2>
        <p>{text(c.body)}</p>
        <Ctas ctas={c.ctas} />
      </div>
    </div>
  );
}

function GalleryOv({ c }) {
  return (
    <div className="ov ov--bottom">
      <div className="panel fade-in">
        {c.heading && <h2 className="h2">{text(c.heading)}</h2>}
        {c.body && <p>{text(c.body)}</p>}
        <Ctas ctas={c.ctas} />
      </div>
    </div>
  );
}

function StepsOv({ c }) {
  const steps = c.steps || [];
  return (
    <div className="ov ov--side">
      <div className="panel fade-in">
        <Eyebrow v={c.eyebrow} />
        <h2 className="h2">{text(c.heading)}</h2>
        {c.body && <p>{text(c.body)}</p>}
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={i} style={{ '--a': i / steps.length, '--b': (i + 1) / steps.length }}>
              <strong>{text(s.title)}</strong>
              <span>{text(s.text)}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function LogoWallOv({ c }) {
  return (
    <div className="ov ov--top">
      <div className="panel panel--wide fade-in">
        {c.heading && <h2 className="h2">{text(c.heading)}</h2>}
        {c.body && <p>{text(c.body)}</p>}
      </div>
    </div>
  );
}

function MapOv({ c }) {
  const q = encodeURIComponent(`${site.business?.name || ''} ${text(c.address)}`);
  return (
    <div className="ov ov--side">
      <div className="panel fade-in">
        {c.heading && <h2 className="h2">{text(c.heading)}</h2>}
        <p>
          <a href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noopener">
            {text(c.address)}
          </a>
        </p>
        {c.phone && (
          <p>
            <a href={`tel:${text(c.phone).replace(/[^\d+]/g, '')}`}>{text(c.phone)}</a>
          </p>
        )}
        {c.hours?.length > 0 && (
          <table className="hours">
            <tbody>
              {c.hours.map((h, i) => (
                <tr key={i}>
                  <th>{text(h.day)}</th>
                  <td>{text(h.time)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Ctas ctas={c.ctas} />
      </div>
    </div>
  );
}

function FinaleOv({ c }) {
  return (
    <div className="ov ov--finale">
      <div className="late-in">
        <h2 className="display display--dark">{text(c.heading)}</h2>
        {c.body && (
          <p className="lead lead--dark">
            {text(c.body)}{' '}
            {c.phone && <a href={`tel:${text(c.phone).replace(/[^\d+]/g, '')}`}>{text(c.phone)}</a>}
          </p>
        )}
        <Ctas ctas={c.ctas} />
      </div>
    </div>
  );
}

function BadgesOv({ c }) {
  return (
    <div className="ov ov--center">
      {c.heading && <h2 className="h2">{text(c.heading)}</h2>}
      <ul className="badges">
        {(c.badges || []).map((b, i) => (
          <li key={i}>
            {b.image && <img src={asset(b.image)} alt="" />}
            <span>{text(b.label ?? b)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const overlays = {
  'hero-photo-depth': Hero,
  'hero-object': Hero,
  'text-reveal': TextRevealOv,
  'service-ring': ServiceRingOv,
  'portrait-spotlight': PortraitOv,
  'photo-gallery-depth': GalleryOv,
  'steps-path': StepsOv,
  'logo-wall': LogoWallOv,
  'trust-badges': BadgesOv,
  'location-map': MapOv,
  'cta-finale': FinaleOv,
};

// Without WebGL (or with reduced motion) each section shows its main image behind the text instead.
export function fallbackImage(scene) {
  const c = scene.content || {};
  return asset(c.image || c.images?.[0] || null);
}
