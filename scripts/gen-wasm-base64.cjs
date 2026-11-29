// Generate wasm-base64.ts with embedded base64 string
const fs = require('fs');
const path = require('path');

const wasmPath = path.join(__dirname, '../public/ffish/ffish.wasm');
const outputPath = path.join(__dirname, '../src/lib/wasm-base64.ts');

const wasmBuffer = fs.readFileSync(wasmPath);
const base64 = wasmBuffer.toString('base64');

// Split into chunks to avoid huge single line
const chunkSize = 10000;
const chunks = [];
for (let i = 0; i < base64.length; i += chunkSize) {
  chunks.push(`"${base64.slice(i, i + chunkSize)}"`);
}

const content = `// Auto-generated WASM base64 - DO NOT EDIT MANUALLY
// Generated from public/ffish/ffish.wasm
// Size: ${wasmBuffer.length} bytes

export const wasmBase64 = [
${chunks.join(',\n')}
].join('');
`;

fs.writeFileSync(outputPath, content);
console.log(`Generated ${outputPath} with ${chunks.length} chunks`);