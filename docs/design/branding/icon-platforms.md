# Choosing the icon by surface

Tocktivity uses the transparent Cuckoo silhouette for the browser, rail, regular web installs and desktop bundles. The Apple touch icon and the maskable web icons supply a full-bleed cream ground for the launcher's crop.

## Project review

| Project | Browser and interface | Install and desktop |
| --- | --- | --- |
| PixelDoll | Its favicon has a charcoal square. Studio uses a transparent light or dark wordmark. | Regular PWA and Windows icons use charcoal tiles. The Mac export gives the tile extra outer clearance, and the maskable exports let the launcher shape the background. |
| GetContext | Its favicon is a transparent, small-size Inverse Spark. The standalone mark and the logo lockups are transparent. | The Windows shortcut PNG and ICO use the transparent spark. A separate charcoal tile serves avatars and busy backgrounds. |
| Pixiful | Its SVG favicon is transparent and switches ink for light and dark. Raster fallback favicons have their own tile. | Regular PWA icons use ink tiles. Maskable and Apple touch exports have a full-bleed ground. |
| Pixilate | Browser SVG, PNG and ICO exports carry a charcoal tile. The site offers transparent mark and lockup files for light and dark surfaces. | Regular PWA icons use a charcoal tile. Maskable and Apple touch exports have a full-bleed ground. |

The review used the four projects' `docs/brand.md`, favicon SVGs, manifests where present, and icon generators. PixelDoll's `PixelDollLogo.svelte` confirms its theme-specific artwork in Studio. GetContext and Pixiful show how standalone marks can give the browser and desktop surfaces more room for the actual artwork.

## Tocktivity's exports

| Surface | Treatment | Reason |
| --- | --- | --- |
| Browser and app rail | The blue case and apricot bird use the same transparent SVG in both themes. The eye shares the case colour. The open rail uses the horizontal logo, whose wordmark adapts to the surface. | The icon's colours keep the silhouette and bird visible on the app's light and dark surfaces. The case uses about 92% of the square. |
| PNG and ICO fallbacks, regular PWA install, Windows, macOS and Linux | The same universal artwork on transparent canvases, exported in each platform's format and sizes. | The operating system supplies the surrounding surface and any platform treatment. |
| Apple Home Screen | Opaque 180 px PNG at `apple-touch-icon`, with a full-bleed ground. | iOS clips the supplied square to its Home Screen shape. |
| Android and other maskable web launchers | Opaque 192 and 512 px PNGs with a full-bleed ground and the mark inside a circle of radius 40% of the square. | The launcher can crop to a circle or another platform shape. |

- Modern browsers can style an embedded SVG from its parent's colour scheme. Tocktivity uses this for the lettering in the horizontal logo. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme)
- Microsoft's icon guidance favours transparent artwork for Windows and describes size-specific files for unplated UI. GNOME supports full-colour PNGs or SVGs for desktop integration. [Microsoft](https://learn.microsoft.com/en-us/windows/apps/design/iconography/app-icon-construction#transparent-backgrounds) · [GNOME](https://developer.gnome.org/documentation/guidelines/maintainer/integrating.html#icons)
- Apple describes macOS applying its rounded canvas to existing icons. A future Icon Composer bundle can use the transparent mark as a foreground layer. The Apple touch export is a separate web clip asset. [Apple app icon session](https://developer.apple.com/videos/play/wwdc2025/220/?time=220) · [Icon Composer](https://developer.apple.com/documentation/Xcode/creating-your-app-icon-using-icon-composer) · [Safari web clip icons](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)
- Chrome recommends separate `any` and `maskable` assets. It describes transparent, tightly fitted regular icons and opaque maskable icons. Android's native adaptive icon format uses separate foreground and background layers. [Maskable PWA icons](https://web.dev/articles/maskable-icon) · [Android adaptive icons](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive)
