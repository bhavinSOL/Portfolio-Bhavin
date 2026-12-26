import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions([EXTTextureWebP]);
const doc = await io.read('.asset-source/pack.glb');
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const tex of doc.getRoot().listTextures()) {
  const color = tex === doc.getRoot().listMaterials()[0].getBaseColorTexture();
  const encoded = await sharp(tex.getImage())
    .resize(color ? 1024 : 512)
    .webp({ quality: 85 })
    .toBuffer();
  tex.setImage(encoded).setMimeType('image/webp').setURI('');
}
await io.write('public/models/trekking.glb', doc);
