# Third-party licenses

Tectra Island is MIT licensed (see [LICENSE](LICENSE)). It ships or builds on the following third-party work.

## Bundled into the site

| Project                                                                                               | Version | License                   | Notice                                                                                         |
| ----------------------------------------------------------------------------------------------------- | ------- | ------------------------- | ---------------------------------------------------------------------------------------------- |
| [three.js](https://threejs.org)                                                                       | 0.187   | MIT                       | [licenses/three-MIT.txt](licenses/three-MIT.txt)                                               |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (via `@fontsource/press-start-2p`) | 5.x     | SIL Open Font License 1.1 | [licenses/press-start-2p-OFL.txt](licenses/press-start-2p-OFL.txt)                             |
| [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) (via `@fontsource/pixelify-sans`)    | 5.x     | SIL Open Font License 1.1 | [licenses/pixelify-sans-OFL.txt](licenses/pixelify-sans-OFL.txt)                               |
| [tectra](https://tectra-ng.com) (`@tectra-ng/*`)                                                      | 0.4     | MIT                       | [github.com/kulakovskyi/tectra-ng](https://github.com/kulakovskyi/tectra-ng/blob/main/LICENSE) |
| [Angular](https://angular.dev) (`@angular/*`)                                                         | 22      | MIT                       | [angular.dev/license](https://angular.dev/license)                                             |
| [RxJS](https://rxjs.dev)                                                                              | 7.8     | Apache 2.0                | [github.com/ReactiveX/rxjs](https://github.com/ReactiveX/rxjs/blob/master/LICENSE.txt)         |
| [tslib](https://github.com/microsoft/tslib)                                                           | 2       | 0BSD                      | [github.com/microsoft/tslib](https://github.com/microsoft/tslib/blob/main/LICENSE.txt)         |

The fonts are used unmodified. Under the OFL they may be bundled and redistributed with software, but not sold on their own, and their reserved font names stay with their authors.

`npm run build` also writes `3rdpartylicenses.txt` with the license text of every JavaScript package in the bundle. Both it and the font licenses are published with the site, at `/3rdpartylicenses.txt` and `/licenses/`.

## Development tools

Nx, ESLint, Prettier, TypeScript, Wrangler and the other `devDependencies` are used to build and check the project and are not shipped to visitors. Their licenses are in their packages under `node_modules`.
