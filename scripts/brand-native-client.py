"""Apply alt:VI visual branding to upstream client/ui_kit.h (revision e00993b)."""
from pathlib import Path
import sys
p = Path(sys.argv[1]) / "client" / "ui_kit.h"
s = p.read_text(encoding="utf-8")
colors = {
    "0x0B0914": "0x09090B", "0x1C1730": "0x242428",
    "0xFF4F8B": "0xD4D4DC", "0xFF9A4D": "0xA8A8B4",
    "0x27D3C3": "0xE2E2E8", "0xFFD166": "0xD4D4DC",
    "0xFFF3E4": "0xF5F5F7", "0xA99FC2": "0xB8B8C2", "0x6F668C": "0x92929B",
}
for old, new in colors.items():
    if old not in s: raise SystemExit("Unexpected upstream palette: " + old)
    s = s.replace(old, new, 1)
a = s.index("inline float logo(float x, float y, float size, uint32_t rgb, bool mono")
b = s.index("// ---- what the interface shows", a)
s = s[:a] + """inline float logo(float x, float y, float size, uint32_t rgb, bool mono, float a = 1.0f) {
    (void)mono;
    return text("alt:VI", x, y, size, BLACK_IT, rgb, a, 0, false);
}

inline float logoWidth(float size) {
    return measure("alt:VI", size, BLACK_IT);
}

""" + s[b:]
p.write_text(s, encoding="utf-8")
