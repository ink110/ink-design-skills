"""Package the Mac app and the companion files using an explicit allowlist."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil,subprocess
base = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as staging:
    top=Path(staging)/'Ink Design Skills'
    (top/'assets').mkdir(parents=True)
    for filename in ('Ink Design Skills.html','ink-design-review.zip','README.md','GUIDE.md','assets/tour-poster.webp','assets/tour-comparison.webp','TESTING.md','THIRD-PARTY.txt','DESIGN.md','assets/compose.png','assets/preview.png','assets/review.png','assets/studio.png','assets/sheets.png','assets/dashboard.png','assets/library.png','assets/批量发货-优化原型.html'):
        shutil.copy2(base/filename,top/filename)
    shutil.copytree(base/'Ink Design Skills.app',top/'Ink Design Skills.app')
    subprocess.run(['ditto','-c','-k','--norsrc','--keepParent',str(top),str(base/'Ink-Design-Skills-local.zip')],check=True)
