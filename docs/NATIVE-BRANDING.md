# Native client branding

The in-game connection screen is drawn by the native client in
`client/ui_kit.h`. The bundled client is based on
[upstream revision e00993b3e3be582eccd6482046fd9479ef7bce20](https://github.com/VI-MP/VI-MP/tree/e00993b3e3be582eccd6482046fd9479ef7bce20),
licensed GPL-3.0-or-later.

To reproduce the visual changes, obtain that revision, run
`python scripts/brand-native-client.py <upstream-source-root>` from the
launcher repository, and build the `vimp` CMake target in its `client`
directory with the upstream build prerequisites. The Windows build used
MSVC x64, libopus 1.5.2, GLM 1.0.1 and the existing ViceHook SDK and library.
The resulting `vimp.asi` is stored as `vimp/vimp.asi` in
`runtime/alt-vi-runtime.zip`. Its original filename is required by the
client loader.
