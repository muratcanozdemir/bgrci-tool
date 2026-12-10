# BG RCI Wegeunfall – Ausfüllhilfe

Use it at **https://muratcanozdemir.github.io/bgrci-tool/**, or run `node build.js` and open
`bgrci-wegeunfall.html` locally. Your answers and scans stay in the browser: a
Content-Security-Policy in the page blocks it from sending them anywhere.

Scan the blank 5-page questionnaire to one PDF, answer the questions, mark the route on a map
screenshot, download the PDF, print and sign page 5, upload the signed scan, download again.

* Only for the form "Fragebogen Wegeunfall (Angaben des Versicherten)", L2037 V0001.
* Nothing is saved; closing the tab discards the answers.
* Answers too long for their box go on an extra "Ergänzungsblatt".
* Characters outside Western European (e.g. ğ, ş) are simplified, with a warning.
* Unofficial, not affiliated with BG RCI, not legal advice. Check every page before sending.

## Changing it
`src/` holds the page, the form definition (`app.js`) and the scan alignment (`detect.js`).
`node build.js` bundles them with `vendor/` (pdf-lib 1.17.1, MIT; pdf.js 3.11.174, Apache-2.0)
into the single HTML file. pdf.js is called with `isEvalSupported: false` (CVE-2024-4367).

Do not commit or share scans: your blank form already carries your name, date of birth,
reference number and a personal login link.
