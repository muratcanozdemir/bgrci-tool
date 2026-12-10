// node build.js  ->  bgrci-wegeunfall.html (one self-contained file)
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let html = read('src/index.html');
for (const [tag, file] of [['PDFLIB', 'vendor/pdf-lib.min.js'], ['PDFJSWORKER', 'vendor/pdf.worker.min.js'],
  ['PDFJS', 'vendor/pdf.min.js'], ['DETECT', 'src/detect.js'], ['APP', 'src/app.js']]) {
  const code = read(file);
  if (/<\/script/i.test(code)) throw new Error(file + ' would end the script tag early');
  html = html.replace(`/*${tag}*/`, () => code);
}
fs.writeFileSync(path.join(__dirname, 'bgrci-wegeunfall.html'), html);
console.log('bgrci-wegeunfall.html', html.length, 'bytes');
