// Meshopt-сжатие геометрии glTF (EXT_meshopt_compression): распаковка и упаковка.
// Blender 5.1 не умеет импортировать meshopt, поэтому модель из Tripo сначала распаковываем,
// а итоговый GLB после Blender снова сжимаем. three.js/drei распаковывают meshopt сами, без CDN.
//
//   node blender/meshopt.mjs decode <in.glb> <out.glb>
//   node blender/meshopt.mjs encode <in.glb> <out.glb>

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [mode, input, output] = process.argv.slice(2);
if (!["decode", "encode"].includes(mode) || !input || !output) {
  console.error("usage: node blender/meshopt.mjs decode|encode <in.glb> <out.glb>");
  process.exit(1);
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

const doc = await io.read(input);
if (mode === "decode") {
  // Убираем расширение — при записи геометрия останется обычными несжатыми буферами.
  doc.getRoot().listExtensionsUsed().find((ext) => ext.extensionName === EXTMeshoptCompression.EXTENSION_NAME)?.dispose();
} else {
  // Квантование + meshopt: позиции, нормали и UV хранятся компактнее, анимации тоже сжимаются.
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
}
await io.write(output, doc);
console.log(`${mode}: ${input} -> ${output}`);
