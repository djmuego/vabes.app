import type { DepotProvider } from '../../layout/projectDepot';
import '../../styles/project-depot.css';

export function ProjectDepot({ providers = [] }: { providers?: readonly DepotProvider[] }) {
  const names = providers.map(provider => `${provider.label}${provider.count > 1 ? ` · ${provider.count}` : ''}`).join(', ');
  const explanation = `Инструменты проекта · ${names ? `Исполнители: ${names}. ` : 'Исполнители пока не назначены. '}Здесь герои берут инструменты и несут их к объекту.`;
  return <div className="gx-site-depot" role="img" aria-label={explanation} title={explanation}>
    <div className="gx-site-depot__sign">
      <span className="gx-site-depot__title">Инструменты</span>
      <div className="gx-site-depot__providers">
        {providers.length ? providers.slice(0, 3).map(provider => <span key={provider.label} data-provider={provider.kind}>
          {provider.label}
        </span>) : <span>Нет назначений</span>}
        {providers.length > 3 ? <span>+{providers.length - 3}</span> : null}
      </div>
    </div>
    <svg className="gx-site-depot__art" aria-hidden="true" viewBox="0 0 96 70" fill="none">
      <ellipse cx="48" cy="65" rx="44" ry="5" fill="#15231d" opacity=".18" />
      <path d="M10 28 47 9l38 19-38 20Z" fill="#687d74" stroke="#c2b493" strokeWidth="1.4" />
      <path d="M10 28v27l37 10V48Zm37 20 38-20v27L47 65Z" fill="#405b56" stroke="#b4a888" strokeWidth="1.4" />
      <path d="M48 30 75 19m-43 11 15-8" stroke="#d9c18e" strokeWidth="2" strokeLinecap="round" />
      <path d="M55 43h19v15H55Z" fill="#233640" stroke="#96aaa2" strokeWidth="1.3" />
      <path d="m61 48-3 3 3 3m8-6 3 3-3 3m-5-7-2 9" stroke="#a9e1ce" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 38 32 34v15l-14 4Z" fill="#b98d5c" stroke="#4b443b" strokeWidth="1.2" />
      <path d="m18 38 7 5 7-9m-7 9v8" stroke="#ead3a2" strokeWidth="1.1" />
      <path d="m39 51 6-2 7 2v9l-7 2-6-2Z" fill="#73988d" stroke="#d2d7b6" strokeWidth=".8" />
      <path d="m41 55 2-1m4-1 2 1" stroke="#e3e9d2" strokeLinecap="round" />
    </svg>
  </div>;
}
