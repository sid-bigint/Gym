# Body map graphics

These scripts draw the body in the app. You only need them to change its shape.

- `flat.json`: muscle outlines from react-native-body-highlighter (MIT), used for head, hands and legs
- `torso.py`: our own chest, back, shoulders and arms, and how wide the V shape is
- `sculpt2.py <view>`: turns outlines into a smooth lit body (`front`, `back`, `ffront`, `fback`)
- `export.py <app folder>`: writes `assets/body/*.webp` and `src/data/bodyShapes.ts`

Run `sculpt2.py` for all four views in this folder, then `export.py`. Needs Python with numpy and Pillow.
