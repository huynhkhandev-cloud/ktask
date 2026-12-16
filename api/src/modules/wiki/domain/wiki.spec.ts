import { collectSubtreeIds, validateWikiMove } from './wiki.entity';

describe('wiki hierarchy rules', () => {
  const pages = [
    { id: 'p1', parentId: null },
    { id: 'p2', parentId: 'p1' },
    { id: 'p3', parentId: 'p2' },
    { id: 'p4', parentId: null },
  ];

  it('collects full subtree for cascade soft delete', () => {
    expect(collectSubtreeIds('p1', pages).sort()).toEqual(['p1', 'p2', 'p3']);
    expect(collectSubtreeIds('p4', pages)).toEqual(['p4']);
  });

  it('refuses self-move and descendant-move cycles', () => {
    expect(validateWikiMove('p1', 'p1', pages)).not.toBeNull();
    expect(validateWikiMove('p1', 'p3', pages)).not.toBeNull();
    expect(validateWikiMove('p1', 'p4', pages)).toBeNull();
    expect(validateWikiMove('p3', null, pages)).toBeNull();
  });
});
