// Layer rules from docs/01-project-structure.md.
const MODULE = '^api/src/modules/([^/]+)/';
const error = (name, from, to) => ({ name, severity: 'error', from, to });

module.exports = {
  forbidden: [
    error('no-circular', {}, { circular: true }),
    error(
      'domain-is-pure',
      { path: `${MODULE}domain/` },
      { path: 'node_modules/(@nestjs|mongoose|express)|/(application|infrastructure|presentation)/' },
    ),
    error(
      'application-not-outward',
      { path: `${MODULE}application/` },
      { path: 'node_modules/(mongoose|@nestjs/mongoose|express)|/(infrastructure|presentation)/' },
    ),
    error(
      'infrastructure-not-presentation',
      { path: `${MODULE}infrastructure/` },
      { path: '/presentation/' },
    ),
    error(
      'presentation-not-persistence',
      { path: `${MODULE}presentation/` },
      { path: '/infrastructure/' },
    ),
    error(
      'modules-use-public-index',
      { path: MODULE },
      { path: '^api/src/modules/', pathNot: ['^api/src/modules/$1/', '^api/src/modules/[^/]+/index\\.ts$'] },
    ),
    error('core-knows-no-module', { path: '^api/src/(core|shared)/' }, { path: '^api/src/(modules|adapters)/' }),
    error('app-shared-is-leaf', { path: '^app/src/shared/' }, { path: '^app/src/(app|pages|features)/' }),
    error('app-features-not-upward', { path: '^app/src/features/' }, { path: '^app/src/(app|pages)/' }),
    error(
      'app-features-use-public-index',
      { path: '^app/src/features/([^/]+)/' },
      { path: '^app/src/features/', pathNot: ['^app/src/features/$1/', '^app/src/features/[^/]+/index\\.ts$'] },
    ),
    error('app-pages-not-upward', { path: '^app/src/pages/' }, { path: '^app/src/app/' }),
    error('contracts-stay-framework-free', { path: '^packages/contracts/src' }, { path: 'node_modules/(@nestjs|mongoose|react)' }),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.json'] },
  },
};
