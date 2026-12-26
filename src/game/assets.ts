export const materialNames = [
  'groves',
  'bark',
  'sandstone',
  'leaf',
  'canopy',
  'forest_ground_04-Diffuse',
  'forest_ground_04-nor_gl',
  'forest_ground_04-Rough',
  'forest_leaves_03-Diffuse',
  'forest_leaves_03-nor_gl',
  'forest_leaves_03-Rough',
  'botanical',
  'basin',
  'understory',
] as const;
export const materialUrls = materialNames.map(
  (name) =>
    (name.startsWith('forest_') || name === 'groves' ? '/models/' : '/materials/') + name + '.webp',
);

let warmed = false;
export function warmForest() {
  if (warmed) return;
  warmed = true;
  for (const url of materialUrls) {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'low';
    image.src = url;
    void image.decode().catch(() => {});
  }
}
