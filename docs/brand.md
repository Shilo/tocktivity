# Tocktivity brand assets

Use these assets to link to Tocktivity, feature it in a project, or write about it.

[View the brand kit overview](design/branding/kit-overview.png).

## Logos

The horizontal logo pairs the Cuckoo with the outlined Tocktivity wordmark. The name aligns with the visual centre of the case. The SVG keeps the same mark in both themes and adapts the lettering to the surface.

| Preview | Best for | Download |
| --- | --- | --- |
| <img src="../public/brand/inline.svg" width="200" alt="Tocktivity"> | Headers, README introductions and links | [Icon and wordmark SVG](../public/brand/inline.svg) |

## Icons

The Cuckoo pairs an apricot bird with a blue clock case. The eye shares the case colour, so it reads as a cutout. Use the same transparent artwork on light and dark surfaces.

| Preview | Best for | Download |
| --- | --- | --- |
| <img src="../public/brand/icon.svg" width="64" alt="Tocktivity Cuckoo icon"> | App buttons, square links, avatars and regular web app installs | [Universal SVG](../public/brand/icon.svg) · Transparent PNGs [1024 px](../public/brand/icon.png), [512 px](../public/icons/icon-512.png) and [192 px](../public/icons/icon-192.png) |
| <img src="../public/favicon.svg" width="32" alt="Tocktivity favicon"> | Browser tabs and bookmarks | [SVG](../public/favicon.svg) · [Multi-size ICO](../public/icons/favicon.ico) · PNGs [16 px](../public/icons/favicon-16.png), [32 px](../public/icons/favicon-32.png) and [48 px](../public/icons/favicon-48.png) |
| <img src="../public/icons/icon-maskable-192.png" width="56" alt="Cuckoo with space for launcher cropping"> | Cropped web launchers and Apple Home Screen | Maskable PNGs [192 px](../public/icons/icon-maskable-192.png) and [512 px](../public/icons/icon-maskable-512.png) · [180 px Apple touch icon](../public/icons/apple-touch-icon.png) |
| <img src="../desktop/src-tauri/icons/32x32.png" width="32" alt="Tocktivity desktop icon"> | Future Tauri bundles | [Windows ICO](../desktop/src-tauri/icons/icon.ico) · [macOS ICNS](../desktop/src-tauri/icons/icon.icns) · [Linux PNG](../desktop/src-tauri/icons/icon.png) · [Additional sizes](../desktop/src-tauri/icons/) |

The case fills about 92% of the square in the transparent exports. The Apple touch and maskable exports supply a full-bleed cream ground so the launcher can apply its own shape. The maskable artwork fits inside the central 80%-diameter circle. [Platform and project review](design/branding/icon-platforms.md)

## Social preview

The website and GitHub repository use the same 1280 × 640 artwork. [Download the PNG](../public/og.png).

<img src="../public/og.png" width="640" alt="Tocktivity beside two timer dials. Make every tick and tock count. Track your hours and bill for your work.">

## Colour and type

| Colour | Hex | Use |
| --- | --- | --- |
| Clock blue | `#3F6596` | Clock case and eye on light and dark surfaces |
| Apricot | `#F4BC86` | Bird |
| Night navy | `#091C45` | Lettering on light surfaces |
| Cream | `#FDF6ED` | Lettering on dark surfaces and mobile launcher ground |

The wordmark is outlined Red Hat Text Semibold with custom spacing, including the opening **To** pair. Use Red Hat Text Semibold for headings and Regular for supporting copy. The logo SVG renders from paths. [Red Hat Text licence](../src/assets/fonts/pdf/OFL-RedHatText.txt)

## Link to Tocktivity

Use the horizontal logo for a labelled link and the Cuckoo for a square link.

```html
<a href="https://shilo.github.io/tocktivity/">
  <img src="https://shilo.github.io/tocktivity/brand/inline.svg" alt="Tocktivity" width="191" height="45">
</a>
```

```html
<a href="https://shilo.github.io/tocktivity/">
  <img src="https://shilo.github.io/tocktivity/brand/icon.svg" alt="Tocktivity" width="48" height="48">
</a>
```

## Usage guidelines

- Write **Tocktivity** as one word with an uppercase T.
- Leave at least the diameter of the bird's eye clear around the visible artwork in layouts. Launcher files have their own padding.
- Use the horizontal logo at 126 px wide or larger. For smaller placements, use the icon, which was tested down to 16 px.
- Place the logo over a quiet area. Keep the proportions and colours of the supplied artwork.

Tocktivity uses the [MIT licence](../LICENSE).

---

## Maintaining the brand artwork

[Sketch Match](design/branding/cuckoo/selected/comparison.png) is the approved design. The [design studies](design/branding/README.md) preserve the earlier rounds.

### How the final artwork was made

- **Icon.** The [Cuckoo master](../public/brand/icon.svg) follows the Sketch Match silhouette. Clock blue keeps the case visible on the app's dark surface, and the apricot bird gives the case and eye a clear edge.
- **Horizontal logo.** The [outlined wordmark](design/branding/wordmark.svg) sits beside the Cuckoo and aligns with the case's visual centre. The lettering switches between night navy and cream based on the reader's theme.

### Asset layout

| Path | Contents |
| --- | --- |
| [`public/brand/`](../public/brand/) | SVG master, horizontal logo and large transparent PNG |
| [`public/favicon.svg`](../public/favicon.svg), [`public/icons/`](../public/icons/) | Favicon and browser-install assets |
| [`desktop/src-tauri/icons/`](../desktop/src-tauri/icons/) | PNG, ICO and ICNS for a future desktop shell |
| [`public/og.png`](../public/og.png) | Website and GitHub share image |

### Rebuild the exports

Run these commands from the repository root with Node.js and ImageMagick 7 with librsvg.

```sh
node scripts/icons.mjs
node scripts/social-preview.mjs
```

Commit the generated artwork under `public/` and `desktop/src-tauri/icons/` with the masters. Run `npm run build` in the checkout where you want to refresh `dist/`. For the performance demo, rebuild `dist-demo/` with `npx vite build --mode demo --outDir dist-demo`. Both output directories are ignored by Git and contain the artwork from their last build.

The web manifest uses versioned icon URLs so installed browsers can detect new art. A browser or launcher may ask the user to approve an icon update. The web launcher builds its startup screen from the manifest icon and background colour.

- [Icon generator](../scripts/icons.mjs) produces the horizontal lockup and bitmap and container encodings. The desktop exports use the intended `desktop/src-tauri/icons/` location for a future shell. [Tauri app icon guide](https://v2.tauri.app/develop/icons/)
- Review the transparent mark at actual 16 and 32 px on the app's light and dark grounds. Check the eye and the edge of the beak, then confirm the maskable artwork fits its safe circle.

### Recreate the social preview

The [social preview generator](../scripts/social-preview.mjs) places the logo and copy over the [original timer still life](design/branding/social-backdrop.jpg). The deeper navy dials and orange pointers give the photograph its own lighting and material tones. The exported image is opaque and stays under 1 MB. Update the Open Graph alt text in [index.html](../index.html) when the art changes. After regenerating, upload the same [PNG](../public/og.png) in GitHub's [repository settings](https://github.com/Shilo/tocktivity/settings) under **General → Social preview**. [Open Graph image fields](https://ogp.me/#structured)

<details>
<summary>Social image prompt</summary>

Built-in ImageGen created the timer still life. The generator places the approved logo and exact copy over it.

```text
Use case: logo-brand
Asset type: original editorial photograph for a wide 2:1 Tocktivity social share card, with the approved logo and typography to be composed separately.
Scene: A warm matte ivory studio surface (#FDF6ED) fills the canvas. On the right, a minimal sculptural still life suggests two independent timing lanes. Two small tactile solid navy (#091C45) mechanical dial objects sit next to each other at staggered offsets, each with a single persimmon-orange (#FD6B30) timing indicator at a different angle. Make them contemporary precision tools with a rounded edge, shallow low relief and a subtly milled finish. Include a soft understated shadow from warm directional daylight. Keep the whole still life compact, quiet, and grounded, with a direct association to parallel timing.
Composition: wide horizontal landscape presentation, slightly overhead, carefully art-directed. Keep the entire left 53 percent empty, flat and close to the specified ivory, with no shadow crossing this area, for an eventual horizontal logo and headline. Concentrate all subject detail and shadows between x=59% and x=94%, leaving margin on all sides. The objects should read clearly at a thumbnail.
Constraints: no text, numerals, tick labels, type, logos, bird shapes, receipt text, people, screens, or watermark. No visual reference to any existing software or brand. One believable photograph, calm and precise, with a limited navy, ivory and persimmon palette.
```

</details>
